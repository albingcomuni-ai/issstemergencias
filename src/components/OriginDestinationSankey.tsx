import React, { useMemo, useState } from 'react';
import { SankeyGraphData, SankeyLinkInput, SankeyNodeInput } from '../lib/executiveAnalytics';

interface OriginDestinationSankeyProps {
  data: SankeyGraphData;
}

interface PositionedNode extends SankeyNodeInput {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface PositionedLink extends SankeyLinkInput {
  key: string;
  path: string;
  color: string;
  midX: number;
  midY: number;
}

function truncateLabel(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1).trimEnd()}…`;
}

export const OriginDestinationSankey: React.FC<OriginDestinationSankeyProps> = ({ data }) => {
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [hoveredLinkKey, setHoveredLinkKey] = useState<string | null>(null);
  const [pinnedTarget, setPinnedTarget] = useState<
    { type: 'node'; id: string } | { type: 'link'; key: string } | null
  >(null);

  const layout = useMemo(() => {
    const numCols = data.columnTitles.length;
    if (data.nodes.length === 0 || numCols < 2) {
      return null;
    }

    const colBuckets: Record<number, SankeyNodeInput[]> = {};
    let maxNodesInAnyCol = 1;
    for (const n of data.nodes) {
      if (!colBuckets[n.column]) colBuckets[n.column] = [];
      colBuckets[n.column].push(n);
      if (colBuckets[n.column].length > maxNodesInAnyCol) {
        maxNodesInAnyCol = colBuckets[n.column].length;
      }
    }

    const svgWidth = 1140;
    const svgHeight = Math.max(360, maxNodesInAnyCol * 54 + 92);
    const topPad = 46;
    const bottomPad = 24;
    const nodeGap = 16;
    const nodeWidth = 16;

    const leftMargin = numCols === 3 ? 265 : 280;
    const rightMargin = numCols === 3 ? 265 : 280;
    const usableSpan = svgWidth - leftMargin - rightMargin - nodeWidth;
    const colStep = numCols > 1 ? usableSpan / (numCols - 1) : 0;

    const nodeMap: Record<string, PositionedNode> = {};
    const colStartX: number[] = [];

    for (let c = 0; c < numCols; c++) {
      const colNodes = colBuckets[c] || [];
      const x = Math.round(leftMargin + c * colStep);
      colStartX.push(x);

      const totalGaps = Math.max(0, colNodes.length - 1) * nodeGap;
      const availH = Math.max(120, svgHeight - topPad - bottomPad - totalGaps);
      const colValue = colNodes.reduce((acc, n) => acc + n.value, 0) || 1;

      const minNodeH = 20;
      const rawHeights = colNodes.map((n) => Math.max(minNodeH, (n.value / colValue) * availH));
      const sumRaw = rawHeights.reduce((a, b) => a + b, 0) || 1;
      const scale = sumRaw > availH ? availH / sumRaw : 1;

      let cursorY = topPad;
      colNodes.forEach((n, idx) => {
        const h = Math.max(12, rawHeights[idx] * scale);
        nodeMap[n.id] = {
          ...n,
          x,
          y: cursorY,
          w: nodeWidth,
          h,
        };
        cursorY += h + nodeGap;
      });
    }

    // Ordenar enlaces por posición Y de origen y destino para minimizar cruces
    const linksBySource: Record<string, SankeyLinkInput[]> = {};
    const linksByTarget: Record<string, SankeyLinkInput[]> = {};

    for (const l of data.links) {
      if (!nodeMap[l.sourceId] || !nodeMap[l.targetId]) continue;
      if (!linksBySource[l.sourceId]) linksBySource[l.sourceId] = [];
      if (!linksByTarget[l.targetId]) linksByTarget[l.targetId] = [];
      linksBySource[l.sourceId].push(l);
      linksByTarget[l.targetId].push(l);
    }

    for (const srcId of Object.keys(linksBySource)) {
      linksBySource[srcId].sort(
        (a, b) => (nodeMap[a.targetId]?.y ?? 0) - (nodeMap[b.targetId]?.y ?? 0),
      );
    }
    for (const tgtId of Object.keys(linksByTarget)) {
      linksByTarget[tgtId].sort(
        (a, b) => (nodeMap[a.sourceId]?.y ?? 0) - (nodeMap[b.sourceId]?.y ?? 0),
      );
    }

    const srcOffsets: Record<string, { sy0: number; sy1: number }> = {};
    for (const [srcId, list] of Object.entries(linksBySource)) {
      const node = nodeMap[srcId];
      let curY = node.y;
      const totalOut = list.reduce((acc, l) => acc + l.value, 0) || 1;
      for (const l of list) {
        const thick = (l.value / totalOut) * node.h;
        srcOffsets[`${l.sourceId}->${l.targetId}`] = { sy0: curY, sy1: curY + thick };
        curY += thick;
      }
    }

    const tgtOffsets: Record<string, { ty0: number; ty1: number }> = {};
    for (const [tgtId, list] of Object.entries(linksByTarget)) {
      const node = nodeMap[tgtId];
      let curY = node.y;
      const totalIn = list.reduce((acc, l) => acc + l.value, 0) || 1;
      for (const l of list) {
        const thick = (l.value / totalIn) * node.h;
        tgtOffsets[`${l.sourceId}->${l.targetId}`] = { ty0: curY, ty1: curY + thick };
        curY += thick;
      }
    }

    const positionedLinks: PositionedLink[] = [];
    for (const l of data.links) {
      const key = `${l.sourceId}->${l.targetId}`;
      const src = nodeMap[l.sourceId];
      const tgt = nodeMap[l.targetId];
      const sOff = srcOffsets[key];
      const tOff = tgtOffsets[key];
      if (!src || !tgt || !sOff || !tOff) continue;

      const x0 = src.x + src.w;
      const x1 = tgt.x;
      const cx = (x0 + x1) / 2;

      const path = [
        `M ${x0} ${sOff.sy0.toFixed(2)}`,
        `C ${cx.toFixed(2)} ${sOff.sy0.toFixed(2)}, ${cx.toFixed(2)} ${tOff.ty0.toFixed(2)}, ${x1} ${tOff.ty0.toFixed(2)}`,
        `L ${x1} ${tOff.ty1.toFixed(2)}`,
        `C ${cx.toFixed(2)} ${tOff.ty1.toFixed(2)}, ${cx.toFixed(2)} ${sOff.sy1.toFixed(2)}, ${x0} ${sOff.sy1.toFixed(2)}`,
        'Z',
      ].join(' ');

      positionedLinks.push({
        ...l,
        key,
        path,
        color: src.color,
        midX: cx,
        midY: ((sOff.sy0 + sOff.sy1) / 2 + (tOff.ty0 + tOff.ty1) / 2) / 2,
      });
    }

    return {
      svgWidth,
      svgHeight,
      numCols,
      nodeWidth,
      colStartX,
      nodes: Object.values(nodeMap),
      links: positionedLinks,
    };
  }, [data]);

  if (!layout || data.totalServices === 0) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        No hay suficientes registros con origen o destino para generar el diagrama Sankey.
      </div>
    );
  }

  const activeNodeId =
    hoveredNodeId ?? (pinnedTarget?.type === 'node' ? pinnedTarget.id : null);
  const activeLinkKey =
    hoveredLinkKey ?? (pinnedTarget?.type === 'link' ? pinnedTarget.key : null);

  const activeLinkObj = activeLinkKey
    ? layout.links.find((l) => l.key === activeLinkKey) ?? null
    : null;
  const activeNodeObj = activeNodeId
    ? layout.nodes.find((n) => n.id === activeNodeId) ?? null
    : null;
  const hasActiveFilter = Boolean(activeNodeObj || activeLinkObj);

  const connectedNodeIds: Record<string, boolean> = {};
  if (activeNodeObj) {
    connectedNodeIds[activeNodeObj.id] = true;
    for (const l of layout.links) {
      if (l.sourceId === activeNodeObj.id) connectedNodeIds[l.targetId] = true;
      if (l.targetId === activeNodeObj.id) connectedNodeIds[l.sourceId] = true;
    }
  } else if (activeLinkObj) {
    connectedNodeIds[activeLinkObj.sourceId] = true;
    connectedNodeIds[activeLinkObj.targetId] = true;
  }

  const topCorridor = layout.links[0] ?? null;

  return (
    <div className="space-y-3">
      <div className="w-full overflow-x-auto print:overflow-visible">
        <svg
          viewBox={`0 0 ${layout.svgWidth} ${layout.svgHeight}`}
          className="w-full min-w-[680px] print:min-w-0 h-auto select-none"
          role="img"
          aria-label="Diagrama Sankey de flujos origen a destino de servicios de ambulancia"
        >
          {/* Títulos de columnas alineados con sus barras */}
          {data.columnTitles.map((title, colIdx) => {
            const colX = layout.colStartX[colIdx] ?? 0;
            const anchor =
              colIdx === 0
                ? 'end'
                : colIdx === layout.numCols - 1
                  ? 'start'
                  : 'middle';
            const labelX =
              colIdx === 0
                ? colX + layout.nodeWidth
                : colIdx === layout.numCols - 1
                  ? colX
                  : colX + layout.nodeWidth / 2;
            return (
              <text
                key={title}
                x={labelX}
                y={22}
                textAnchor={anchor}
                className="fill-slate-600 text-[11px] font-semibold"
              >
                {title}
              </text>
            );
          })}

          {/* Flujos (Ribbons) */}
          <g>
            {layout.links.map((link) => {
              const isHighlighted =
                (activeLinkObj && activeLinkObj.key === link.key) ||
                (activeNodeObj !== null &&
                  (link.sourceId === activeNodeObj.id || link.targetId === activeNodeObj.id));

              const fillOpacity = !hasActiveFilter ? 0.34 : isHighlighted ? 0.72 : 0.08;

              return (
                <path
                  key={link.key}
                  d={link.path}
                  fill={link.color}
                  fillOpacity={fillOpacity}
                  stroke={isHighlighted ? link.color : 'none'}
                  strokeOpacity={isHighlighted ? 0.85 : 0}
                  strokeWidth={isHighlighted ? 0.8 : 0}
                  className="transition-opacity duration-150 cursor-pointer"
                  onMouseEnter={() => {
                    setHoveredLinkKey(link.key);
                    setHoveredNodeId(null);
                  }}
                  onMouseLeave={() => setHoveredLinkKey(null)}
                  onClick={() =>
                    setPinnedTarget((prev) =>
                      prev?.type === 'link' && prev.key === link.key
                        ? null
                        : { type: 'link', key: link.key },
                    )
                  }
                >
                  <title>
                    {`${link.sourceLabel} → ${link.targetLabel}: ${link.value} servicio(s) (${link.percentOfTotal.toFixed(1)}%) · ${link.totalKm} km`}
                  </title>
                </path>
              );
            })}
          </g>

          {/* Nodos */}
          <g>
            {layout.nodes.map((node) => {
              const isHighlighted = !hasActiveFilter || Boolean(connectedNodeIds[node.id]);
              const isLastCol = node.column === layout.numCols - 1;
              const isMidCol = layout.numCols === 3 && node.column === 1;

              const labelX = isLastCol
                ? node.x + node.w + 10
                : isMidCol
                  ? node.x + node.w / 2
                  : node.x - 10;
              const textAnchor = isLastCol ? 'start' : isMidCol ? 'middle' : 'end';
              const maxChars = isMidCol ? 22 : 28;
              const pct =
                data.totalServices > 0 ? ((node.value / data.totalServices) * 100).toFixed(0) : '0';

              return (
                <g
                  key={node.id}
                  className="cursor-pointer"
                  opacity={isHighlighted ? 1 : 0.25}
                  onMouseEnter={() => {
                    setHoveredNodeId(node.id);
                    setHoveredLinkKey(null);
                  }}
                  onMouseLeave={() => setHoveredNodeId(null)}
                  onClick={() =>
                    setPinnedTarget((prev) =>
                      prev?.type === 'node' && prev.id === node.id
                        ? null
                        : { type: 'node', id: node.id },
                    )
                  }
                >
                  <title>
                    {`${node.label}: ${node.value} servicio(s) (${pct}%)`}
                  </title>
                  <rect
                    x={node.x}
                    y={node.y}
                    width={node.w}
                    height={node.h}
                    rx={2}
                    fill={node.color}
                  />
                  {isMidCol && (
                    <rect
                      x={labelX - 96}
                      y={node.y + node.h / 2 - 9}
                      width={192}
                      height={18}
                      rx={3}
                      fill="#FFFFFF"
                      fillOpacity={0.94}
                      stroke="#E2E8F0"
                      strokeWidth={0.75}
                    />
                  )}
                  <text
                    x={labelX}
                    y={node.y + node.h / 2}
                    dy="0.35em"
                    textAnchor={textAnchor}
                    className="fill-slate-800 text-[11px] font-medium"
                  >
                    {truncateLabel(node.label, maxChars)}{' '}
                    <tspan className="fill-slate-500 font-mono text-[10px]">
                      ({node.value})
                    </tspan>
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Barra cuantitativa de lectura al pasar el cursor o fijar un nodo/flujo */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700">
        {activeLinkObj ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-900">
              {activeLinkObj.sourceLabel} → {activeLinkObj.targetLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums font-semibold text-teal-900">
              {activeLinkObj.value} {activeLinkObj.value === 1 ? 'servicio' : 'servicios'} (
              {activeLinkObj.percentOfTotal.toFixed(1)}%)
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-600">
              {activeLinkObj.totalKm.toLocaleString('es-MX')} km acumulados
            </span>
          </div>
        ) : activeNodeObj ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-900">{activeNodeObj.label}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums font-semibold text-teal-900">
              {activeNodeObj.value} {activeNodeObj.value === 1 ? 'servicio' : 'servicios'} (
              {((activeNodeObj.value / data.totalServices) * 100).toFixed(1)}% del total)
            </span>
          </div>
        ) : topCorridor ? (
          <div className="flex flex-wrap items-center gap-2 text-slate-600">
            <span>Flujo principal:</span>
            <span className="font-semibold text-slate-900">
              {topCorridor.sourceLabel} → {topCorridor.targetLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {topCorridor.value} ({topCorridor.percentOfTotal.toFixed(1)}%)
            </span>
          </div>
        ) : (
          <span>Pasa el cursor o haz clic en un nodo o flujo para inspeccionar detalles.</span>
        )}

        <div className="no-print flex items-center gap-3 text-[11px] text-slate-500">
          <span>Haz clic en un flujo o nodo para fijar la selección</span>
          {pinnedTarget && (
            <button
              type="button"
              onClick={() => setPinnedTarget(null)}
              className="text-teal-900 font-medium hover:underline cursor-pointer"
            >
              Limpiar selección
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
