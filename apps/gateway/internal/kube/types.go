package kube

import (
	"math"
	"strconv"
	"strings"
	"time"
)

// Only the fields the gateway reads are declared. In particular a container has no Env, Args,
// Command or VolumeMounts field, so those values are never even held in memory.

type Meta struct {
	Name              string            `json:"name"`
	Namespace         string            `json:"namespace"`
	UID               string            `json:"uid"`
	Labels            map[string]string `json:"labels"`
	CreationTimestamp time.Time         `json:"creationTimestamp"`
	DeletionTimestamp *time.Time        `json:"deletionTimestamp"`
}

type Resources struct {
	Requests map[string]string `json:"requests"`
	Limits   map[string]string `json:"limits"`
}

type Container struct {
	Name      string    `json:"name"`
	Image     string    `json:"image"`
	Resources Resources `json:"resources"`
}

type ContainerStatus struct {
	Name         string `json:"name"`
	Ready        bool   `json:"ready"`
	RestartCount int    `json:"restartCount"`
	ImageID      string `json:"imageID"`
}

type Pod struct {
	Metadata Meta `json:"metadata"`
	Spec     struct {
		NodeName   string      `json:"nodeName"`
		Containers []Container `json:"containers"`
	} `json:"spec"`
	Status struct {
		Phase             string            `json:"phase"`
		StartTime         *time.Time        `json:"startTime"`
		ContainerStatuses []ContainerStatus `json:"containerStatuses"`
	} `json:"status"`
}

type PodMetrics struct {
	Metadata   Meta `json:"metadata"`
	Containers []struct {
		Usage map[string]string `json:"usage"`
	} `json:"containers"`
}

type Node struct {
	Metadata Meta `json:"metadata"`
	Status   struct {
		Capacity    map[string]string `json:"capacity"`
		Allocatable map[string]string `json:"allocatable"`
		Conditions  []struct {
			Type   string `json:"type"`
			Status string `json:"status"`
		} `json:"conditions"`
	} `json:"status"`
}

type NodeMetrics struct {
	Metadata Meta              `json:"metadata"`
	Usage    map[string]string `json:"usage"`
}

type Event struct {
	Reason         string     `json:"reason"`
	Message        string     `json:"message"`
	LastTimestamp  *time.Time `json:"lastTimestamp"`
	FirstTimestamp *time.Time `json:"firstTimestamp"`
	EventTime      *time.Time `json:"eventTime"`
	Metadata       Meta       `json:"metadata"`
	InvolvedObject struct {
		Kind      string `json:"kind"`
		Namespace string `json:"namespace"`
		Name      string `json:"name"`
	} `json:"involvedObject"`
}

// When returns the most recent timestamp the event carries.
func (e Event) When() time.Time {
	for _, t := range []*time.Time{e.LastTimestamp, e.EventTime, e.FirstTimestamp} {
		if t != nil && !t.IsZero() {
			return *t
		}
	}
	return e.Metadata.CreationTimestamp
}

type HistoryEntry struct {
	Revision   string    `json:"revision"`
	DeployedAt time.Time `json:"deployedAt"`
}

type Application struct {
	Metadata Meta `json:"metadata"`
	Status   struct {
		Sync struct {
			Status   string `json:"status"`
			Revision string `json:"revision"`
		} `json:"sync"`
		Health struct {
			Status string `json:"status"`
		} `json:"health"`
		History []HistoryEntry `json:"history"`
	} `json:"status"`
}

// MilliCPU parses a CPU quantity ("2", "250m", "123456789n", "1500u") into millicores.
func MilliCPU(q string) int64 {
	v, ok := parse(q)
	if !ok {
		return 0
	}
	return int64(math.Round(v * 1000))
}

// MiB parses a memory quantity ("128Mi", "1Gi", "123456Ki", "500M", "1048576") into MiB.
func MiB(q string) int64 {
	v, ok := parse(q)
	if !ok {
		return 0
	}
	return int64(math.Round(v / (1 << 20)))
}

// Bytes parses a memory quantity into bytes.
func Bytes(q string) float64 {
	v, _ := parse(q)
	return v
}

var suffixes = []struct {
	s string
	m float64
}{
	{"Ki", 1 << 10}, {"Mi", 1 << 20}, {"Gi", 1 << 30}, {"Ti", 1 << 40},
	{"n", 1e-9}, {"u", 1e-6}, {"m", 1e-3}, {"k", 1e3}, {"M", 1e6}, {"G", 1e9}, {"T", 1e12},
}

func parse(q string) (float64, bool) {
	q = strings.TrimSpace(q)
	if q == "" {
		return 0, false
	}
	mult := 1.0
	for _, s := range suffixes {
		if strings.HasSuffix(q, s.s) {
			q, mult = strings.TrimSuffix(q, s.s), s.m
			break
		}
	}
	v, err := strconv.ParseFloat(q, 64)
	if err != nil || v < 0 || math.IsInf(v, 0) || math.IsNaN(v) {
		return 0, false
	}
	return v * mult, true
}
