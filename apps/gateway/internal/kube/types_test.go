package kube

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestQuantities(t *testing.T) {
	cpu := map[string]int64{"2": 2000, "250m": 250, "123456789n": 123, "1500u": 2, "0.5": 500, "": 0, "abc": 0, "-1": 0}
	for in, want := range cpu {
		if got := MilliCPU(in); got != want {
			t.Errorf("MilliCPU(%q) = %d, want %d", in, got, want)
		}
	}
	mem := map[string]int64{"128Mi": 128, "1Gi": 1024, "131072Ki": 128, "1048576": 1, "500M": 477, "": 0}
	for in, want := range mem {
		if got := MiB(in); got != want {
			t.Errorf("MiB(%q) = %d, want %d", in, got, want)
		}
	}
}

// A pod's environment must never be decoded, so it can never be sent anywhere.
func TestPodDropsEnv(t *testing.T) {
	raw := `{"metadata":{"name":"web-1","annotations":{"secret":"x"}},
	  "spec":{"containers":[{"name":"web","image":"nginx","env":[{"name":"DB_PASSWORD","value":"hunter2"}],
	  "args":["--token=hunter2"]}]},"status":{"phase":"Running","podIP":"10.42.0.9"}}`
	var p Pod
	if err := json.Unmarshal([]byte(raw), &p); err != nil {
		t.Fatal(err)
	}
	out, _ := json.Marshal(p)
	for _, leak := range []string{"hunter2", "DB_PASSWORD", "10.42.0.9", "annotations"} {
		if strings.Contains(string(out), leak) {
			t.Errorf("decoded pod still holds %q: %s", leak, out)
		}
	}
}
