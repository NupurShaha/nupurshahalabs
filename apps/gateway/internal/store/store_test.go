package store

import "testing"

func TestXactsToTPS(t *testing.T) {
	p := func(v int64) *int64 { return &v }
	slots := make([]*int64, 31)
	slots[28], slots[29], slots[30] = p(600), p(1200), p(100) // restart between 29 and 30
	got := xactsToTPS(slots)
	if len(got) != 30 {
		t.Fatalf("len %d", len(got))
	}
	if got[27] != 0 || got[28] != 10 || got[29] != 0 {
		t.Fatalf("tail = %v", got[26:])
	}
	if len(xactsToTPS(nil)) != 30 {
		t.Fatal("empty input must still give 30 points")
	}
}
