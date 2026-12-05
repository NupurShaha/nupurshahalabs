// Package sanitize turns upstream strings into values that are safe to show to anyone.
//
// Rules (docs/adr/0004-gateway-threat-model.md): allowed characters only, length caps, no IPs,
// no URLs, no internal hostnames, no image digests, no query strings, and nothing a visitor
// typed may be shown to other visitors unless it names a page that exists on this site.
package sanitize

import (
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"
)

// Hidden replaces a request path that must not be shown.
const Hidden = "(hidden)"

var (
	reIPv4    = regexp.MustCompile(`\b(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?\b`)
	reIPv6    = regexp.MustCompile(`(?i)\[?\b(?:[0-9a-f]{0,4}:){2,7}[0-9a-f]{0,4}\b\]?(?::\d+)?`)
	reURL     = regexp.MustCompile(`(?i)\b[a-z][a-z0-9+.-]*://[^\s"']+`)
	reDigest  = regexp.MustCompile(`@?sha256:[0-9a-f]{12,64}`)
	reHost    = regexp.MustCompile(`(?i)\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:svc|cluster\.local|internal|local|localdomain|lan|oraclevcn\.com|compute\.internal)\b(?:\.cluster\.local)?`)
	reQuoted  = regexp.MustCompile(`"([^"]*)"`)
	reDNSName = regexp.MustCompile(`^[a-z0-9]([-a-z0-9.]*[a-z0-9])?$`)
	reColo    = regexp.MustCompile(`^[A-Z]{3}$`)
	rePath    = regexp.MustCompile(`^/[A-Za-z0-9/._~-]*$`)
	reWord    = regexp.MustCompile(`^[A-Za-z][A-Za-z0-9 ,.:()/_-]*$`)
	reSQLHead = regexp.MustCompile(`(?i)^(select|insert|update|delete|with)\b`)
)

// Text cleans free text such as a Kubernetes event message: control characters and runs of
// whitespace collapse to one space, IPs, URLs, digests and internal hostnames are redacted,
// the real node name is replaced by its display name, and the result is capped at max runes.
func Text(s string, max int, aliases map[string]string) string {
	s = strings.Map(func(r rune) rune {
		if unicode.IsControl(r) || r == utf8.RuneError {
			return ' '
		}
		return r
	}, s)
	s = reURL.ReplaceAllString(s, "[url]")
	s = reDigest.ReplaceAllString(s, "")
	s = reIPv4.ReplaceAllString(s, "[ip]")
	s = reIPv6.ReplaceAllStringFunc(s, func(m string) string {
		// Times such as 12:30:45 look like IPv6 to the regexp; keep anything with at most two
		// colons, no hex letter and no double colon.
		if strings.Contains(m, "::") || strings.Count(m, ":") >= 3 || strings.ContainsAny(strings.ToLower(m), "abcdef") {
			return "[ip]"
		}
		return m
	})
	s = reHost.ReplaceAllString(s, "[host]")
	s = reQuoted.ReplaceAllStringFunc(s, func(m string) string {
		inner := m[1 : len(m)-1]
		if strings.Contains(inner, "/") && strings.Contains(inner, ":") {
			return `"` + Image(inner) + `"`
		}
		return m
	})
	for real, display := range aliases {
		if real != "" {
			s = strings.ReplaceAll(s, real, display)
		}
	}
	s = strings.Join(strings.Fields(s), " ")
	return capRunes(s, max)
}

// Name returns a Kubernetes object name if it is a valid DNS-1123 name of at most 63 characters,
// otherwise fallback.
func Name(s, fallback string) string {
	if len(s) == 0 || len(s) > 63 || !reDNSName.MatchString(s) {
		return fallback
	}
	return s
}

// Image shortens an image reference to "name:tag": no registry, no owner path, no digest, and a
// tag of at most 20 characters. "ghcr.io/o/site-web:sha-0123456789ab@sha256:..." becomes
// "site-web:sha-0123456789ab".
func Image(ref string) string {
	ref = reDigest.ReplaceAllString(strings.TrimSpace(ref), "")
	if i := strings.LastIndex(ref, "/"); i >= 0 {
		ref = ref[i+1:]
	}
	name, tag, hasTag := strings.Cut(ref, ":")
	name = Name(strings.ToLower(name), "image")
	if !hasTag || tag == "" {
		return name
	}
	clean := strings.Map(func(r rune) rune {
		if r < 128 && (unicode.IsLetter(r) || unicode.IsDigit(r) || r == '.' || r == '-' || r == '_') {
			return r
		}
		return -1
	}, tag)
	if clean == "" {
		return name
	}
	return name + ":" + capRunes(clean, 20)
}

// Colo extracts the Cloudflare edge city from a CF-Ray value such as "8f2c1a2b3c4d5e6f-BOM".
// Anything that is not exactly three capital letters is dropped.
func Colo(ray string) string {
	i := strings.LastIndexByte(ray, '-')
	if i < 0 {
		return ""
	}
	c := ray[i+1:]
	if !reColo.MatchString(c) {
		return ""
	}
	return c
}

// Method keeps the methods this site serves and folds everything else into "OTHER".
func Method(m string) string {
	switch m {
	case "GET", "HEAD", "POST":
		return m
	default:
		return "OTHER"
	}
}

// Path decides what a request log line may show. A path is shown only when the response was
// 2xx or 304 (the page exists on this site), the query string is dropped, and only plain URL
// characters up to 64 long are allowed. Everything else is Hidden, so visitors cannot write
// text onto the page by requesting made-up URLs.
func Path(p string, status int) string {
	// Only a 2xx or a 304 proves the page exists. Any other 3xx is hidden: nginx redirects every
	// path with a trailing slash, so a 301 would let a visitor write their own text into the log.
	if (status < 200 || status >= 300) && status != 304 {
		return Hidden
	}
	if i := strings.IndexAny(p, "?#"); i >= 0 {
		p = p[:i]
	}
	if len(p) == 0 || len(p) > 64 || !rePath.MatchString(p) || strings.Contains(p, "//") {
		return Hidden
	}
	return p
}

// SQL keeps a normalised statement from pg_stat_statements only if it is a plain DML or query
// statement without string literals, collapses whitespace and caps it at 120 characters.
// Utility statements (ALTER ROLE ... PASSWORD and so on) are never shown.
func SQL(q string) (string, bool) {
	q = strings.Join(strings.Fields(q), " ")
	if !reSQLHead.MatchString(q) || strings.ContainsAny(q, "'\\;") || strings.Contains(q, "$$") {
		return "", false
	}
	for _, r := range q {
		if r > 126 || (r < 32) {
			return "", false
		}
	}
	return capRunes(q, 120), true
}

// Word keeps short labels such as an event reason or an Argo CD status: letters first, a small
// set of punctuation, at most max characters. Anything else becomes fallback.
func Word(s string, max int, fallback string) string {
	s = strings.TrimSpace(s)
	if s == "" || !reWord.MatchString(s) {
		return fallback
	}
	return capRunes(s, max)
}

// Commit keeps the first line of a commit message, cleaned like Text and capped at 72.
func Commit(msg string) string {
	first, _, _ := strings.Cut(msg, "\n")
	return Text(first, 72, nil)
}

// SHA keeps the first 7 hex characters of a commit SHA.
func SHA(s string) string {
	if len(s) < 7 {
		return ""
	}
	for _, r := range s[:7] {
		if !strings.ContainsRune("0123456789abcdef", r) {
			return ""
		}
	}
	return s[:7]
}

func capRunes(s string, max int) string {
	if max <= 0 || utf8.RuneCountInString(s) <= max {
		return s
	}
	r := []rune(s)
	return strings.TrimSpace(string(r[:max-1])) + "…"
}
