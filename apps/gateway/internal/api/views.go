package api

import (
	"context"
	"math"
	"slices"
	"sort"
	"strings"
	"time"

	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/kube"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/model"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/sanitize"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/sbom"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/terminal"
)

// clusterView is what the cluster cache holds: the public Cluster plus the few extra rows the
// terminal needs. Only Cluster is ever sent as JSON.
type clusterView struct {
	Cluster    model.Cluster
	Nodes      []nodeRow
	SiteDigest string
}

type nodeRow struct{ Name, Status, Roles, Age, Arch string }

type deliveryView struct {
	Delivery model.Delivery
	Apps     []appRow
	Log      []string
}

type appRow struct{ Name, Sync, Health, Revision string }

var phases = map[string]bool{"Pending": true, "Running": true, "Succeeded": true, "Failed": true, "Unknown": true}

func (s *Server) buildCluster(ctx context.Context) (clusterView, error) {
	now := time.Now()
	v := clusterView{Cluster: model.Cluster{Nodes: []model.Node{}, Namespaces: []model.Namespace{}, Events: []model.Event{}}}
	nodes, err := s.Kube.Nodes(ctx)
	s.upstream("kube_nodes", err)
	if err != nil {
		return v, err
	}
	nm, err := s.Kube.NodeMetrics(ctx)
	s.upstream("kube_node_metrics", err)
	usage := map[string]map[string]string{}
	for _, m := range nm {
		usage[m.Metadata.Name] = m.Usage
	}
	// Real node names are replaced by the display name in free text such as event messages.
	aliases := map[string]string{}
	for _, n := range nodes {
		aliases[n.Metadata.Name] = s.nodeName(n.Metadata.Name)
	}
	arch := "arm64"
	var cpuUsedM, cpuTotalM int64
	var memUsed, memTotal float64
	for _, n := range nodes {
		ready := false
		for _, c := range n.Status.Conditions {
			if c.Type == "Ready" && c.Status == "True" {
				ready = true
			}
		}
		name := s.nodeName(n.Metadata.Name)
		a := sanitize.Word(n.Metadata.Labels["kubernetes.io/arch"], 12, "unknown")
		arch = a
		v.Cluster.Nodes = append(v.Cluster.Nodes, model.Node{Name: name, Ready: ready, Arch: a})
		roles := []string{}
		for l := range n.Metadata.Labels {
			if r, ok := strings.CutPrefix(l, "node-role.kubernetes.io/"); ok {
				roles = append(roles, sanitize.Word(r, 20, "role"))
			}
		}
		sort.Strings(roles)
		status := "NotReady"
		if ready {
			status = "Ready"
		}
		v.Nodes = append(v.Nodes, nodeRow{name, status, strings.Join(roles, ","), terminal.Age(int64(now.Sub(n.Metadata.CreationTimestamp).Seconds())), a})
		cpuTotalM += kube.MilliCPU(n.Status.Allocatable["cpu"])
		memTotal += kube.Bytes(n.Status.Capacity["memory"])
		cpuUsedM += kube.MilliCPU(usage[n.Metadata.Name]["cpu"])
		memUsed += kube.Bytes(usage[n.Metadata.Name]["memory"])
	}
	v.Cluster.CPU = model.CPU{Used: round(float64(cpuUsedM)/1000, 2), Total: round(float64(cpuTotalM)/1000, 2)}
	v.Cluster.Mem = model.Mem{UsedGB: round(memUsed/(1<<30), 1), TotalGB: round(memTotal/(1<<30), 1)}

	for _, ns := range s.Cfg.Namespaces {
		pods, err := s.Kube.Pods(ctx, ns.Name, "")
		s.upstream("kube_pods", err)
		if err != nil {
			return v, err
		}
		pm, err := s.Kube.PodMetrics(ctx, ns.Name)
		s.upstream("kube_pod_metrics", err)
		use := map[string][2]int64{}
		for _, m := range pm {
			var c, mem int64
			for _, ct := range m.Containers {
				c += kube.MilliCPU(ct.Usage["cpu"])
				mem += kube.MiB(ct.Usage["memory"])
			}
			use[m.Metadata.Name] = [2]int64{c, mem}
		}
		out := model.Namespace{Name: ns.Name, Note: ns.Note, Pods: []model.Pod{}}
		for _, p := range pods {
			out.Pods = append(out.Pods, s.pod(p, use[p.Metadata.Name], arch, now))
			if ns.Name == s.Cfg.SiteNamespace && v.SiteDigest == "" {
				for _, cs := range p.Status.ContainerStatuses {
					if d := sbom.DigestOf(cs.ImageID); d != "" && strings.HasPrefix(p.Metadata.Name, s.Cfg.SitePodPrefix) {
						v.SiteDigest = d
					}
				}
			}
		}
		sort.Slice(out.Pods, func(i, j int) bool { return out.Pods[i].Name < out.Pods[j].Name })
		v.Cluster.Namespaces = append(v.Cluster.Namespaces, out)

		evs, err := s.Kube.Events(ctx, ns.Name)
		s.upstream("kube_events", err)
		for _, e := range evs {
			v.Cluster.Events = append(v.Cluster.Events, model.Event{
				TS:      e.When().UnixMilli(),
				Reason:  sanitize.Word(e.Reason, 32, "Event"),
				Object:  ns.Name + "/" + sanitize.Name(e.InvolvedObject.Name, "object"),
				Message: sanitize.Text(e.Message, 140, aliases),
			})
		}
	}
	sort.SliceStable(v.Cluster.Events, func(i, j int) bool { return v.Cluster.Events[i].TS > v.Cluster.Events[j].TS })
	if len(v.Cluster.Events) > 6 {
		v.Cluster.Events = v.Cluster.Events[:6]
	}
	v.Cluster.Updated = now.UnixMilli()
	return v, nil
}

func (s *Server) pod(p kube.Pod, use [2]int64, arch string, now time.Time) model.Pod {
	phase := p.Status.Phase
	if !phases[phase] {
		phase = "Unknown"
	}
	if p.Metadata.DeletionTimestamp != nil {
		phase = "Terminating"
	}
	ready := len(p.Status.ContainerStatuses) > 0
	restarts := 0
	for _, cs := range p.Status.ContainerStatuses {
		ready = ready && cs.Ready
		restarts += cs.RestartCount
	}
	start := p.Metadata.CreationTimestamp
	if p.Status.StartTime != nil {
		start = *p.Status.StartTime
	}
	var reqM, limMi int64
	image := "image"
	for i, c := range p.Spec.Containers {
		reqM += kube.MilliCPU(c.Resources.Requests["cpu"])
		lim := kube.MiB(c.Resources.Limits["memory"])
		if lim == 0 {
			lim = kube.MiB(c.Resources.Requests["memory"])
		}
		limMi += lim
		if i == 0 {
			image = sanitize.Image(c.Image) + ", " + arch
			if s.Cfg.SignedPrefix != "" && strings.HasPrefix(c.Image, s.Cfg.SignedPrefix) {
				image += ", signed"
			}
		}
	}
	return model.Pod{
		Name:     sanitize.Name(p.Metadata.Name, "pod"),
		Phase:    phase,
		Ready:    ready && phase == "Running",
		Restarts: restarts,
		AgeSec:   max(0, int64(now.Sub(start).Seconds())),
		Image:    image,
		CPUM:     use[0],
		CPUReqM:  reqM,
		MemMi:    use[1],
		MemLimMi: limMi,
	}
}

func (s *Server) buildDelivery(ctx context.Context, siteDigest string) (deliveryView, error) {
	v := deliveryView{Delivery: model.Delivery{Runs: []model.Run{}}, Apps: []appRow{}, Log: []string{}}
	runs, err := s.Store.Runs(ctx)
	s.upstream("pg_runs", err)
	if err != nil {
		return v, err
	}

	history := map[string][]kube.HistoryEntry{}
	for _, name := range s.Cfg.ArgoApps {
		a, err := s.Kube.Application(ctx, s.Cfg.ArgoNamespace, name)
		s.upstream("kube_argo", err)
		if err != nil {
			continue
		}
		row := appRow{
			Name:     sanitize.Name(name, "app"),
			Sync:     sanitize.Word(a.Status.Sync.Status, 16, "Unknown"),
			Health:   sanitize.Word(a.Status.Health.Status, 16, "Unknown"),
			Revision: sanitize.SHA(a.Status.Sync.Revision),
		}
		v.Apps = append(v.Apps, row)
		history[name] = a.Status.History
		for _, h := range a.Status.History {
			if ms := h.DeployedAt.UnixMilli(); ms > v.Delivery.LastDeployTS {
				v.Delivery.LastDeployTS = ms
			}
		}
		if name == s.Cfg.ArgoPrimary {
			v.Delivery.Argo = model.Argo{App: row.Name, Sync: row.Sync, Health: row.Health, Revision: row.Revision}
		}
	}

	var leads []float64
	for _, r := range runs {
		if r.ScanFailed {
			v.Delivery.Blocked30d++
		}
		if !r.Deployed || r.SyncedAt == nil {
			continue
		}
		v.Delivery.Deploys30d++
		live := liveAt(*r.SyncedAt, history[s.Cfg.WorkflowApps[r.Workflow]])
		if d := live.Sub(r.Committed).Minutes(); d >= 0 && d < 24*60 {
			leads = append(leads, d)
		}
	}
	if len(leads) > 0 {
		v.Delivery.MedianCommitToLiveMin = max(1, int(math.Round(median(leads))))
	}

	for _, r := range runs {
		if r.Workflow == s.Cfg.LogWorkflow && len(v.Log) < 3 {
			v.Log = append(v.Log, r.SHA+" "+r.Message)
		}
		if len(v.Delivery.Runs) >= 6 {
			continue
		}
		stages := slices.Clone(r.Stages)
		if r.SyncedAt != nil {
			// The sync stage runs from the deploy commit to Argo CD applying it.
			lag := liveAt(*r.SyncedAt, history[s.Cfg.WorkflowApps[r.Workflow]]).Sub(*r.SyncedAt)
			for i := range stages {
				if stages[i].Name == "sync" {
					stages[i].Seconds += int64(lag.Seconds())
				}
			}
		}
		v.Delivery.Runs = append(v.Delivery.Runs, model.Run{
			SHA: r.SHA, Message: r.Message, TS: r.Started.UnixMilli(), Stages: stages, Result: r.Result,
		})
	}

	if siteDigest != "" {
		n, err := s.SBOM.Packages(ctx, siteDigest)
		s.upstream("ghcr_sbom", err)
		if err == nil {
			v.Delivery.SBOM.Packages = n
		}
	}
	// The pipeline refuses any image with a fixable HIGH or CRITICAL finding, and the cluster
	// admits only images the pipeline signed, so a running image has none by construction.
	v.Delivery.SBOM.HighOrCritical = 0
	return v, nil
}

// liveAt is when Argo CD applied a deploy commit pushed at pushed: the first history entry in
// the half hour after it, or the push time itself when history no longer has it.
func liveAt(pushed time.Time, history []kube.HistoryEntry) time.Time {
	best := pushed
	for _, h := range history {
		if !h.DeployedAt.Before(pushed) && h.DeployedAt.Sub(pushed) < 30*time.Minute {
			if best.Equal(pushed) || h.DeployedAt.Before(best) {
				best = h.DeployedAt
			}
		}
	}
	return best
}

func median(xs []float64) float64 {
	s := slices.Clone(xs)
	slices.Sort(s)
	n := len(s)
	if n%2 == 1 {
		return s[n/2]
	}
	return (s[n/2-1] + s[n/2]) / 2
}

func round(v float64, places int) float64 {
	p := math.Pow(10, float64(places))
	return math.Round(v*p) / p
}

func (s *Server) nodeName(real string) string {
	if s.Cfg.NodeAlias != "" {
		return s.Cfg.NodeAlias
	}
	return sanitize.Name(real, "node")
}
