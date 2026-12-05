// Package model holds the console data contract (docs/redesign/ARCHITECTURE.md, "Console data
// contract"). It mirrors apps/web/src/lib/live-types.ts field for field.
//
// Every response the gateway sends is built from these structs. Nothing is copied from upstream
// JSON, so a field that is not declared here cannot leak.
package model

type Pod struct {
	Name     string `json:"name"`
	Phase    string `json:"phase"`
	Ready    bool   `json:"ready"`
	Restarts int    `json:"restarts"`
	AgeSec   int64  `json:"ageSec"`
	Image    string `json:"image"`
	CPUM     int64  `json:"cpuM"`
	CPUReqM  int64  `json:"cpuReqM"`
	MemMi    int64  `json:"memMi"`
	MemLimMi int64  `json:"memLimMi"`
}

type Namespace struct {
	Name string `json:"name"`
	Note string `json:"note"`
	Pods []Pod  `json:"pods"`
}

type Event struct {
	TS      int64  `json:"ts"`
	Reason  string `json:"reason"`
	Object  string `json:"object"`
	Message string `json:"message"`
}

type Node struct {
	Name  string `json:"name"`
	Ready bool   `json:"ready"`
	Arch  string `json:"arch"`
}

type CPU struct {
	Used  float64 `json:"used"`
	Total float64 `json:"total"`
}

type Mem struct {
	UsedGB  float64 `json:"usedGB"`
	TotalGB float64 `json:"totalGB"`
}

type Cluster struct {
	Nodes      []Node      `json:"nodes"`
	CPU        CPU         `json:"cpu"`
	Mem        Mem         `json:"mem"`
	Namespaces []Namespace `json:"namespaces"`
	Events     []Event     `json:"events"`
	Updated    int64       `json:"updated"`
}

type Stage struct {
	Name    string `json:"name"`
	Seconds int64  `json:"seconds"`
	Result  string `json:"result"`
}

type Run struct {
	SHA     string  `json:"sha"`
	Message string  `json:"message"`
	TS      int64   `json:"ts"`
	Stages  []Stage `json:"stages"`
	Result  string  `json:"result"`
}

type Argo struct {
	App      string `json:"app"`
	Sync     string `json:"sync"`
	Health   string `json:"health"`
	Revision string `json:"revision"`
}

type SBOM struct {
	Packages       int `json:"packages"`
	HighOrCritical int `json:"highOrCritical"`
}

type Delivery struct {
	LastDeployTS          int64 `json:"lastDeployTs"`
	Deploys30d            int   `json:"deploys30d"`
	MedianCommitToLiveMin int   `json:"medianCommitToLiveMin"`
	Blocked30d            int   `json:"blocked30d"`
	Argo                  Argo  `json:"argo"`
	SBOM                  SBOM  `json:"sbom"`
	Runs                  []Run `json:"runs"`
}

type RequestLine struct {
	TS     int64  `json:"ts"`
	Method string `json:"method"`
	Path   string `json:"path"`
	Status int    `json:"status"`
	Ms     int    `json:"ms"`
	Colo   string `json:"colo"`
}

type Budget struct {
	SLOPct   float64 `json:"sloPct"`
	UsedMin  float64 `json:"usedMin"`
	TotalMin float64 `json:"totalMin"`
}

type Traffic struct {
	P95Ms        int           `json:"p95Ms"`
	P99Ms        int           `json:"p99Ms"`
	RPM          []int         `json:"rpm"`
	ErrorRatePct float64       `json:"errorRatePct"`
	Budget       Budget        `json:"budget"`
	Recent       []RequestLine `json:"recent"`
}

type Pool struct {
	Size int `json:"size"`
	Busy int `json:"busy"`
	Idle int `json:"idle"`
}

type Query struct {
	Shape  string  `json:"shape"`
	MeanMs float64 `json:"meanMs"`
	Calls  int64   `json:"calls"`
}

type Data struct {
	Pool        Pool      `json:"pool"`
	TPS         []float64 `json:"tps"`
	CacheHitPct float64   `json:"cacheHitPct"`
	SizeMB      int64     `json:"sizeMB"`
	Queries     []Query   `json:"queries"`
}

type Health struct {
	Status    string `json:"status"`
	Version   string `json:"version"`
	PodsReady string `json:"podsReady"`
}

type TerminalReply struct {
	Kind  string   `json:"kind"`
	Lines []string `json:"lines"`
}

type ChaosReply struct {
	Accepted      bool   `json:"accepted"`
	Pod           string `json:"pod,omitempty"`
	NextAllowedTS int64  `json:"nextAllowedTs"`
}

// Snapshot is what the leader writes to the site's live-snapshot ConfigMap.
type Snapshot struct {
	AsOf     int64    `json:"asOf"`
	Cluster  Cluster  `json:"cluster"`
	Delivery Delivery `json:"delivery"`
	Traffic  Traffic  `json:"traffic"`
	Data     Data     `json:"data"`
	Health   Health   `json:"health"`
}
