// Package terminal matches console terminal input against a fixed allowlist.
//
// Input is never executed or parsed as a command line. It is trimmed, runs of whitespace become
// one space, it is capped, and then it must equal one of the allowlisted strings exactly.
package terminal

import (
	"strings"
	"unicode/utf8"
)

// MaxInput is the longest input that is even looked at.
const MaxInput = 120

// The allowlist. Keep it in step with TERMINAL_COMMANDS in apps/web/src/lib/live-types.ts.
const (
	GetPods  = "kubectl get pods -n site"
	GetNodes = "kubectl get nodes"
	TopPods  = "kubectl top pods -n site"
	AppList  = "argocd app list"
	GitLog   = "git log --oneline -3"
	Health   = "curl -s /api/health"
)

var allowed = map[string]bool{
	GetPods: true, GetNodes: true, TopPods: true, AppList: true, GitLog: true, Health: true,
}

// Commands returns the allowlist in display order.
func Commands() []string {
	return []string{GetPods, GetNodes, TopPods, AppList, GitLog, Health}
}

// Normalize trims the input, collapses whitespace and caps it at MaxInput bytes on a rune
// boundary.
func Normalize(in string) string {
	if len(in) > 4*MaxInput {
		in = in[:4*MaxInput]
	}
	s := strings.Join(strings.Fields(in), " ")
	if len(s) > MaxInput {
		s = s[:MaxInput]
		for !utf8.ValidString(s) {
			s = s[:len(s)-1]
		}
	}
	return s
}

// Match returns the allowlisted command the input names, or "" when there is none.
func Match(in string) string {
	s := Normalize(in)
	if allowed[s] {
		return s
	}
	return ""
}

// Table lays out rows like kubectl does: each column padded to its widest cell plus three
// spaces, the last column unpadded.
func Table(rows [][]string) []string {
	if len(rows) == 0 {
		return []string{}
	}
	widths := make([]int, len(rows[0]))
	for _, r := range rows {
		for i, c := range r {
			if i < len(widths) && utf8.RuneCountInString(c)+3 > widths[i] {
				widths[i] = utf8.RuneCountInString(c) + 3
			}
		}
	}
	out := make([]string, 0, len(rows))
	for _, r := range rows {
		var b strings.Builder
		for i, c := range r {
			b.WriteString(c)
			if i < len(r)-1 && i < len(widths) {
				b.WriteString(strings.Repeat(" ", widths[i]-utf8.RuneCountInString(c)))
			}
		}
		out = append(out, b.String())
	}
	return out
}

// Age formats seconds like kubectl's AGE column.
func Age(sec int64) string {
	switch {
	case sec < 60:
		return itoa(max(sec, 0)) + "s"
	case sec < 3600:
		return itoa(sec/60) + "m"
	case sec < 86400:
		return itoa(sec/3600) + "h"
	default:
		return itoa(sec/86400) + "d"
	}
}

func itoa(n int64) string {
	if n == 0 {
		return "0"
	}
	var b [20]byte
	i := len(b)
	for n > 0 {
		i--
		b[i] = byte('0' + n%10)
		n /= 10
	}
	return string(b[i:])
}
