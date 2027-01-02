import React, { useState, useEffect, useMemo } from 'react';
import {
  Network,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Search,
  Plus,
  Trash2,
  GitBranch,
  ArrowLeft,
  AlertCircle
} from 'lucide-react';
import {
  KnowledgeGraphService,
  NODE_TYPE_COLORS,
  RELATIONSHIP_LABELS,
  type GraphNode,
  type GraphSnapshot
} from '../../services/knowledgeGraphService';
import { useToast } from '../common/ToastContext';
import type { EntityType } from '../../types';

interface GraphViewProps {
  onNavigateTo?: (screen: string) => void;
}

export const GraphView: React.FC<GraphViewProps> = ({ onNavigateTo }) => {
  const { showToast } = useToast();
  const [snapshot, setSnapshot] = useState<GraphSnapshot>({ nodes: [], edges: [], orphans: [] });
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | EntityType>('all');
  const [showLabels, setShowLabels] = useState(true);
  const [onlyNeighborhood, setOnlyNeighborhood] = useState(false);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [historyStack, setHistoryStack] = useState<string[]>([]);
  const [pathStartId, setPathStartId] = useState<string>('');
  const [pathEndId, setPathEndId] = useState<string>('');

  // Pan & Zoom
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panOrigin, setPanOrigin] = useState({ x: 0, y: 0 });

  // Create relationship form
  const [newTargetKey, setNewTargetKey] = useState('');
  const [newRelLabel, setNewRelLabel] = useState<string>('related_to');

  const loadGraph = async () => {
    setLoading(true);
    try {
      const data = await KnowledgeGraphService.buildGraph();
      setSnapshot(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGraph();
  }, []);

  const selectNode = (id: string) => {
    if (selectedNodeId && selectedNodeId !== id) {
      setHistoryStack((prev) => [...prev.slice(-15), selectedNodeId]);
    }
    setSelectedNodeId(id);
  };

  const handleBack = () => {
    if (historyStack.length === 0) return;
    const prev = historyStack[historyStack.length - 1];
    setHistoryStack((s) => s.slice(0, -1));
    setSelectedNodeId(prev);
  };

  const selectedNode = useMemo(
    () => snapshot.nodes.find((n) => n.id === selectedNodeId) || null,
    [snapshot.nodes, selectedNodeId]
  );

  const connectedEdges = useMemo(() => {
    if (!selectedNodeId) return [];
    return snapshot.edges.filter((e) => e.source === selectedNodeId || e.target === selectedNodeId);
  }, [snapshot.edges, selectedNodeId]);

  const highlightedPath = useMemo(() => {
    if (!pathStartId || !pathEndId) return [];
    return KnowledgeGraphService.findShortestPath(snapshot.edges, pathStartId, pathEndId);
  }, [snapshot.edges, pathStartId, pathEndId]);

  const highlightedPathSet = useMemo(() => new Set(highlightedPath), [highlightedPath]);

  const visibleNodes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const neighborIds = new Set<string>();
    if (onlyNeighborhood && selectedNodeId) {
      neighborIds.add(selectedNodeId);
      connectedEdges.forEach((e) => {
        neighborIds.add(e.source);
        neighborIds.add(e.target);
      });
    }

    return snapshot.nodes.filter((n) => {
      if (typeFilter !== 'all' && n.type !== typeFilter) return false;
      if (onlyNeighborhood && selectedNodeId && !neighborIds.has(n.id)) return false;
      if (q && !n.label.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [snapshot.nodes, searchTerm, typeFilter, onlyNeighborhood, selectedNodeId, connectedEdges]);

  const visibleNodeIds = useMemo(() => new Set(visibleNodes.map((n) => n.id)), [visibleNodes]);
  const visibleEdges = useMemo(
    () => snapshot.edges.filter((e) => visibleNodeIds.has(e.source) && visibleNodeIds.has(e.target)),
    [snapshot.edges, visibleNodeIds]
  );

  const nodeMap = useMemo(() => new Map(snapshot.nodes.map((n) => [n.id, n])), [snapshot.nodes]);

  const handleAddEdge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNode || !newTargetKey) return;
    const target = nodeMap.get(newTargetKey);
    if (!target) return;
    await KnowledgeGraphService.createEdge(
      selectedNode.type,
      selectedNode.entityId,
      target.type,
      target.entityId,
      newRelLabel
    );
    setNewTargetKey('');
    await loadGraph();
    showToast(`Linked ${selectedNode.label} -> ${target.label}`, { type: 'success' });
  };

  const handleRemoveEdge = async (persistedId: string) => {
    await KnowledgeGraphService.deleteEdge(persistedId);
    await loadGraph();
    showToast('Relationship removed');
  };

  const openRecordScreen = (node: GraphNode) => {
    if (!onNavigateTo) return;
    const map: Partial<Record<EntityType, string>> = {
      project: 'projects',
      task: 'tasks',
      memory: 'memory',
      note: 'notes',
      goal: 'goals',
      decision: 'loops',
      open_loop: 'loops',
      person: 'family'
    };
    onNavigateTo(map[node.type] || 'home');
  };

  return (
    <div className="page-wrapper" style={{ maxWidth: '1320px', margin: '0 auto', padding: '18px 18px 80px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: 700, margin: 0 }}>Knowledge Graph</h2>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>
            {snapshot.nodes.length} records · {snapshot.edges.length} connections · {snapshot.orphans.length} unlinked
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative' }}>
            <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Highlight / filter node..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ paddingLeft: '30px', width: '190px', fontSize: '12.5px' }}
            />
          </div>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as any)} style={{ width: 'auto', fontSize: '12.5px' }}>
            <option value="all">All Types</option>
            <option value="project">Projects</option>
            <option value="goal">Goals</option>
            <option value="task">Tasks</option>
            <option value="memory">Memories</option>
            <option value="note">Notes</option>
            <option value="decision">Decisions</option>
            <option value="person">People</option>
            <option value="open_loop">Open Loops</option>
          </select>
          <button type="button" onClick={() => setShowLabels((p) => !p)} className={`btn btn-sm ${showLabels ? 'btn-primary' : 'btn-secondary'}`}>
            Labels
          </button>
          <button type="button" onClick={() => setOnlyNeighborhood((p) => !p)} disabled={!selectedNodeId} className={`btn btn-sm ${onlyNeighborhood ? 'btn-primary' : 'btn-secondary'}`}>
            1-Hop Focus
          </button>
          {historyStack.length > 0 && (
            <button type="button" onClick={handleBack} className="btn btn-secondary btn-sm">
              <ArrowLeft size={14} /> Back
            </button>
          )}
        </div>
      </div>

      {/* Path Explorer */}
      <div className="card" style={{ padding: '10px 14px', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <GitBranch size={14} /> Path Explorer:
        </span>
        <select value={pathStartId} onChange={(e) => setPathStartId(e.target.value)} style={{ width: 'auto', fontSize: '12px' }}>
          <option value="">Start node...</option>
          {snapshot.nodes.map((n) => (
            <option key={n.id} value={n.id}>{n.label} ({n.type})</option>
          ))}
        </select>
        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>to</span>
        <select value={pathEndId} onChange={(e) => setPathEndId(e.target.value)} style={{ width: 'auto', fontSize: '12px' }}>
          <option value="">Target node...</option>
          {snapshot.nodes.map((n) => (
            <option key={n.id} value={n.id}>{n.label} ({n.type})</option>
          ))}
        </select>
        {pathStartId && pathEndId && (
          <span style={{ fontSize: '12px', fontWeight: 600, color: highlightedPath.length > 0 ? 'var(--accent)' : 'var(--warning)' }}>
            {highlightedPath.length > 0
              ? `Path (${highlightedPath.length - 1} hops): ${highlightedPath.map((id) => nodeMap.get(id)?.label).join(' → ')}`
              : 'No path connects these records.'}
          </span>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(270px, 330px)', gap: '14px', alignItems: 'start' }}>
        {/* SVG Graph Canvas */}
        <div className="card" style={{ padding: 0, overflow: 'hidden', position: 'relative', height: '560px', background: 'var(--bg-subtle)' }}>
          {/* Zoom Controls */}
          <div style={{ position: 'absolute', top: '10px', right: '10px', zIndex: 10, display: 'flex', gap: '4px' }}>
            <button type="button" onClick={() => setZoom((z) => Math.min(2.4, z + 0.2))} className="btn btn-secondary btn-sm" aria-label="Zoom in"><ZoomIn size={14} /></button>
            <button type="button" onClick={() => setZoom((z) => Math.max(0.4, z - 0.2))} className="btn btn-secondary btn-sm" aria-label="Zoom out"><ZoomOut size={14} /></button>
            <button type="button" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} className="btn btn-secondary btn-sm" aria-label="Fit to view"><Maximize2 size={14} /></button>
          </div>

          {loading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)' }}>
              Building graph from local records...
            </div>
          ) : visibleNodes.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '24px', textAlign: 'center' }}>
              <Network size={36} style={{ color: 'var(--accent)', marginBottom: '10px' }} />
              <div style={{ fontWeight: 700 }}>No records in graph yet</div>
              <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>
                Create tasks, projects, or memories to visualize your connected life graph.
              </div>
            </div>
          ) : (
            <svg
              width="100%"
              height="100%"
              viewBox="0 0 900 600"
              style={{ cursor: isPanning ? 'grabbing' : 'grab', userSelect: 'none' }}
              onMouseDown={(e) => {
                setIsPanning(true);
                setPanOrigin({ x: e.clientX - pan.x, y: e.clientY - pan.y });
              }}
              onMouseMove={(e) => {
                if (!isPanning) return;
                setPan({ x: e.clientX - panOrigin.x, y: e.clientY - panOrigin.y });
              }}
              onMouseUp={() => setIsPanning(false)}
              onMouseLeave={() => setIsPanning(false)}
            >
              <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                {/* Edges */}
                {visibleEdges.map((edge) => {
                  const s = nodeMap.get(edge.source);
                  const t = nodeMap.get(edge.target);
                  if (!s || !t) return null;
                  const onPath = highlightedPathSet.has(edge.source) && highlightedPathSet.has(edge.target);
                  const isConnected = edge.source === selectedNodeId || edge.target === selectedNodeId;
                  return (
                    <g key={edge.id}>
                      <line
                        x1={s.x}
                        y1={s.y}
                        x2={t.x}
                        y2={t.y}
                        stroke={onPath ? 'var(--accent)' : isConnected ? 'var(--text-primary)' : 'var(--border-strong)'}
                        strokeWidth={onPath ? 2.8 : isConnected ? 2 : 1.1}
                        strokeOpacity={onPath || isConnected ? 0.9 : 0.45}
                      />
                      {isConnected && (
                        <text
                          x={(s.x + t.x) / 2}
                          y={(s.y + t.y) / 2 - 4}
                          fontSize="9"
                          fill="var(--text-secondary)"
                          textAnchor="middle"
                        >
                          {edge.label.replace('_', ' ')}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Nodes */}
                {visibleNodes.map((node) => {
                  const isSelected = node.id === selectedNodeId;
                  const onPath = highlightedPathSet.has(node.id);
                  const color = NODE_TYPE_COLORS[node.type] || '#7865D7';
                  const r = Math.min(16, 7 + node.degree * 1.4);
                  return (
                    <g
                      key={node.id}
                      transform={`translate(${node.x}, ${node.y})`}
                      onClick={(e) => {
                        e.stopPropagation();
                        selectNode(node.id);
                      }}
                      style={{ cursor: 'pointer' }}
                    >
                      <circle
                        r={isSelected || onPath ? r + 4 : r}
                        fill={color}
                        stroke={isSelected ? 'var(--text-primary)' : onPath ? 'var(--accent)' : 'var(--bg-surface)'}
                        strokeWidth={isSelected ? 3 : 2}
                      />
                      {showLabels && (
                        <text
                          y={r + 13}
                          textAnchor="middle"
                          fontSize="10.5"
                          fontWeight={isSelected ? 700 : 500}
                          fill="var(--text-primary)"
                        >
                          {node.label.length > 20 ? `${node.label.slice(0, 19)}…` : node.label}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            </svg>
          )}
        </div>

        {/* Right Contextual Inspector & Accessible Node List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="card" style={{ padding: '14px' }}>
            {!selectedNode ? (
              <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                Select a node on the canvas or from the accessible list below to inspect connections or add relationships.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div>
                    <span style={{ fontSize: '10.5px', fontWeight: 700, textTransform: 'uppercase', color: NODE_TYPE_COLORS[selectedNode.type] || 'var(--accent)' }}>
                      {selectedNode.type.replace('_', ' ')}
                    </span>
                    <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '2px 0 0' }}>{selectedNode.label}</h3>
                  </div>
                  <button type="button" onClick={() => openRecordScreen(selectedNode)} className="btn btn-primary btn-sm">
                    Open
                  </button>
                </div>

                {/* Connections */}
                <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', marginTop: '4px' }}>
                  Connections ({connectedEdges.length})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', maxHeight: '160px', overflowY: 'auto' }}>
                  {connectedEdges.map((edge) => {
                    const otherId = edge.source === selectedNode.id ? edge.target : edge.source;
                    const other = nodeMap.get(otherId);
                    if (!other) return null;
                    return (
                      <div key={edge.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 8px', borderRadius: '7px', background: 'var(--bg-subtle)', fontSize: '12px' }}>
                        <button
                          type="button"
                          onClick={() => selectNode(other.id)}
                          style={{ background: 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left', color: 'var(--text-primary)', fontWeight: 500, padding: 0 }}
                        >
                          <span style={{ color: 'var(--text-muted)' }}>{edge.label.replace('_', ' ')}:</span> {other.label}
                        </button>
                        {edge.persistedId && (
                          <button type="button" onClick={() => handleRemoveEdge(edge.persistedId!)} className="btn-ghost" style={{ padding: '2px', color: 'var(--danger)' }} aria-label="Remove edge">
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Link to another record */}
                <form onSubmit={handleAddEdge} style={{ display: 'flex', flexDirection: 'column', gap: '6px', paddingTop: '8px', borderTop: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-secondary)' }}>Create Relationship</div>
                  <select value={newRelLabel} onChange={(e) => setNewRelLabel(e.target.value)} style={{ fontSize: '12px' }}>
                    {RELATIONSHIP_LABELS.map((rl) => (
                      <option key={rl} value={rl}>{rl.replace('_', ' ')}</option>
                    ))}
                  </select>
                  <select value={newTargetKey} onChange={(e) => setNewTargetKey(e.target.value)} style={{ fontSize: '12px' }}>
                    <option value="">Select target record...</option>
                    {snapshot.nodes
                      .filter((n) => n.id !== selectedNode.id)
                      .map((n) => (
                        <option key={n.id} value={n.id}>{n.label} ({n.type})</option>
                      ))}
                  </select>
                  <button type="submit" className="btn btn-secondary btn-sm" style={{ gap: '4px' }}>
                    <Plus size={13} /> Link Record
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Keyboard-accessible Node & Orphan List */}
          <div className="card" style={{ padding: '12px' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>Accessible Node Directory ({visibleNodes.length})</span>
              {snapshot.orphans.length > 0 && (
                <span style={{ fontSize: '11px', color: 'var(--warning)', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                  <AlertCircle size={11} /> {snapshot.orphans.length} orphans
                </span>
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '220px', overflowY: 'auto' }}>
              {visibleNodes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => selectNode(n.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '6px 8px',
                    borderRadius: '6px',
                    border: n.id === selectedNodeId ? '1px solid var(--accent)' : '1px solid transparent',
                    background: n.id === selectedNodeId ? 'var(--accent-light)' : 'transparent',
                    cursor: 'pointer',
                    textAlign: 'left',
                    fontSize: '12.5px'
                  }}
                >
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text-primary)' }}>
                    {n.label}
                  </span>
                  <span style={{ fontSize: '10.5px', color: 'var(--text-muted)', flexShrink: 0, marginLeft: '6px' }}>
                    {n.type} · {n.degree}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
