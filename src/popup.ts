// Popup script for Accessibility Tree Inspector
// Based on Puppeteer's Accessibility implementation

import type { SerializedAXNode } from './types';

interface SnapshotResult {
  nodes: SerializedAXNode[];
  totalNodes: number;
  interestingNodes: number;
}

// DOM elements
const statusEl = document.getElementById('status') as HTMLElement;
const treeContainerEl = document.getElementById('treeContainer') as HTMLElement;
const nodeCountEl = document.getElementById('nodeCount') as HTMLElement;
const statsEl = document.getElementById('stats') as HTMLElement;
const pageInfoEl = document.getElementById('pageInfo') as HTMLElement;
const searchInputEl = document.getElementById('searchInput') as HTMLInputElement;
const getFullTreeBtn = document.getElementById('getFullTreeBtn') as HTMLButtonElement;
const getPartialTreeBtn = document.getElementById('getPartialTreeBtn') as HTMLButtonElement;
const refreshBtn = document.getElementById('refreshBtn') as HTMLButtonElement;
const copyBtn = document.getElementById('copyBtn') as HTMLButtonElement;

let currentTabId: number | null = null;
let currentTree: SnapshotResult | null = null;
let expandedNodes = new Set<string>();
let nodeIdCounter = 0;

// Generate unique ID for tree nodes
function generateNodeId(): string {
  return `node-${nodeIdCounter++}`;
}

// Initialize
async function init(): Promise<void> {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!tab) return
    if (tab.id) {
      currentTabId = tab.id;
      pageInfoEl.textContent = `${tab.title || 'Untitled'} - ${new URL(tab.url!).hostname}`;
    }
  } catch (error) {
    console.error('Failed to get current tab:', error);
  }
}

// Update status display
function setStatus(status: 'ready' | 'loading' | 'error', message?: string): void {
  statusEl.classList.remove('loading', 'error');
  statusEl.textContent = message || status;

  if (status === 'loading') {
    statusEl.classList.add('loading');
  } else if (status === 'error') {
    statusEl.classList.add('error');
  }
}

// Set buttons enabled/disabled state
function setButtonsEnabled(enabled: boolean): void {
  getFullTreeBtn.disabled = !enabled;
  getPartialTreeBtn.disabled = !enabled;
  refreshBtn.disabled = !enabled;
  // Copy button is enabled separately when tree is loaded
}

// Enable copy button when tree is available
function setCopyButtonEnabled(enabled: boolean): void {
  copyBtn.disabled = !enabled;
}

// Get accessibility tree
async function getAccessibilityTree(interestingOnly: boolean = true): Promise<void> {
  if (!currentTabId) {
    setStatus('error', 'No tab selected');
    return;
  }

  setStatus('loading', 'Loading...');
  setButtonsEnabled(false);
  setCopyButtonEnabled(false);
  treeContainerEl.innerHTML = '<div class="placeholder"><p>Loading accessibility tree...</p></div>';

  try {
    const response = await chrome.runtime.sendMessage({
      action: 'getAccessibilityTree',
      tabId: currentTabId,
      interestingOnly: interestingOnly,
    });

    if (response.success) {
      currentTree = response.data as SnapshotResult;
      expandedNodes.clear();
      nodeIdCounter = 0;
      renderTree(currentTree);
      setStatus('ready', 'Loaded');
      setCopyButtonEnabled(true);
    } else {
      throw new Error(response.error || 'Failed to get accessibility tree');
    }
  } catch (error) {
    console.error('Error getting accessibility tree:', error);
    setStatus('error', 'Error');
    treeContainerEl.innerHTML = `<div class="placeholder"><p style="color: var(--error-color)">Error: ${(error as Error).message}</p></div>`;
  } finally {
    setButtonsEnabled(true);
  }
}

// Render accessibility tree (serialized format)
function renderTree(tree: SnapshotResult): void {
  const nodes = tree.nodes || [];
  nodeCountEl.textContent = tree.interestingNodes.toString();
  statsEl.style.display = 'flex';

  if (nodes.length === 0) {
    treeContainerEl.innerHTML = '<div class="placeholder"><p>No accessibility nodes found.</p></div>';
    return;
  }

  const treeEl = document.createElement('div');
  treeEl.className = 'ax-tree';

  // Render tree recursively (already serialized with nested children)
  const renderNode = (node: SerializedAXNode, depth: number): HTMLElement => {
    const nodeId = generateNodeId();
    const nodeEl = document.createElement('div');
    nodeEl.className = 'ax-node';
    nodeEl.dataset.nodeId = nodeId;
    nodeEl.dataset.depth = depth.toString();

    const isExpanded = expandedNodes.has(nodeId);
    const hasChildren = node.children && node.children.length > 0;

    // Create header
    const headerEl = document.createElement('div');
    headerEl.className = 'ax-node-header';
    if (isExpanded) nodeEl.classList.add('expanded');

    // Store node data for search
    (nodeEl as any)._nodeData = node;

    // Toggle button
    const toggleEl = document.createElement('span');
    toggleEl.className = 'ax-toggle';
    toggleEl.textContent = hasChildren ? (isExpanded ? '▼' : '▶') : '·';
    headerEl.appendChild(toggleEl);

    // Role
    const roleEl = document.createElement('span');
    roleEl.className = 'ax-role';
    roleEl.textContent = node.role;
    if (node.ignored) {
      roleEl.classList.add('ax-ignored');
    }
    headerEl.appendChild(roleEl);

    // Name
    if (node.name) {
      const nameEl = document.createElement('span');
      nameEl.className = 'ax-name';
      nameEl.textContent = `"${node.name}"`;
      headerEl.appendChild(nameEl);
    }

    nodeEl.appendChild(headerEl);

    // Add properties as badges
    const propsContainer = document.createElement('div');
    propsContainer.className = 'ax-props';

    // Boolean properties
    const boolProps: (keyof SerializedAXNode)[] = [
      'disabled', 'expanded', 'focused', 'modal', 'multiline',
      'multiselectable', 'readonly', 'required', 'selected'
    ];
    for (const prop of boolProps) {
      if (node[prop] === true) {
        const badge = document.createElement('span');
        badge.className = 'ax-badge ax-badge-boolean';
        badge.textContent = prop;
        propsContainer.appendChild(badge);
      }
    }

    // Tristate properties
    if (node.checked !== undefined) {
      const badge = document.createElement('span');
      badge.className = 'ax-badge ax-badge-tristate';
      badge.textContent = `checked: ${node.checked}`;
      propsContainer.appendChild(badge);
    }
    if (node.pressed !== undefined) {
      const badge = document.createElement('span');
      badge.className = 'ax-badge ax-badge-tristate';
      badge.textContent = `pressed: ${node.pressed}`;
      propsContainer.appendChild(badge);
    }

    // Level
    if (node.level !== undefined) {
      const badge = document.createElement('span');
      badge.className = 'ax-badge ax-badge-number';
      badge.textContent = `level: ${node.level}`;
      propsContainer.appendChild(badge);
    }

    // Value range
    if (node.valuemin !== undefined || node.valuemax !== undefined) {
      const badge = document.createElement('span');
      badge.className = 'ax-badge ax-badge-number';
      const parts: string[] = [];
      if (node.valuemin !== undefined) parts.push(`min: ${node.valuemin}`);
      if (node.valuemax !== undefined) parts.push(`max: ${node.valuemax}`);
      badge.textContent = parts.join(', ');
      propsContainer.appendChild(badge);
    }

    // Other properties
    if (node.description) {
      const badge = document.createElement('span');
      badge.className = 'ax-badge ax-badge-string';
      badge.textContent = `desc: "${node.description}"`;
      propsContainer.appendChild(badge);
    }
    if (node.value !== undefined) {
      const badge = document.createElement('span');
      badge.className = 'ax-badge ax-badge-string';
      badge.textContent = `value: "${node.value}"`;
      propsContainer.appendChild(badge);
    }

    // Token properties
    const tokenProps: (keyof SerializedAXNode)[] = [
      'autocomplete', 'haspopup', 'invalid', 'orientation'
    ];
    for (const prop of tokenProps) {
      if (node[prop]) {
        const badge = document.createElement('span');
        badge.className = 'ax-badge ax-badge-token';
        badge.textContent = `${prop}: ${node[prop]}`;
        propsContainer.appendChild(badge);
      }
    }

    if (propsContainer.children.length > 0) {
      nodeEl.appendChild(propsContainer);
    }

    // Add selector info for automation
    if (node.selectors) {
      const selectorEl = document.createElement('div');
      selectorEl.className = 'ax-selector';

      if (node.selectors.cssSelector) {
        const cssBadge = document.createElement('span');
        cssBadge.className = 'ax-badge ax-badge-selector';
        cssBadge.title = 'CSS Selector - Click to copy';
        cssBadge.textContent = node.selectors.cssSelector;
        cssBadge.style.cssText = 'cursor: pointer; font-family: monospace; max-width: 300px; overflow: hidden; text-overflow: ellipsis;';
        cssBadge.addEventListener('click', async (e) => {
          e.stopPropagation();
          try {
            await navigator.clipboard.writeText(node.selectors!.cssSelector!);
            cssBadge.textContent = '✓ Copied!';
            setTimeout(() => {
              cssBadge.textContent = node.selectors!.cssSelector!;
            }, 1500);
          } catch (err) {
            console.error('Failed to copy:', err);
          }
        });
        selectorEl.appendChild(cssBadge);
      }

      if (node.selectors.id) {
        const idBadge = document.createElement('span');
        idBadge.className = 'ax-badge ax-badge-id';
        idBadge.textContent = `#${node.selectors.id}`;
        idBadge.title = 'Element ID';
        selectorEl.appendChild(idBadge);
      }

      if (node.selectors.className) {
        const classBadge = document.createElement('span');
        classBadge.className = 'ax-badge ax-badge-class';
        const classes = node.selectors.className.split(/\s+/).slice(0, 3).join('.');
        classBadge.textContent = `.${classes}${node.selectors.className.split(/\s+/).length > 3 ? '...' : ''}`;
        classBadge.title = `Classes: ${node.selectors.className}`;
        selectorEl.appendChild(classBadge);
      }

      nodeEl.appendChild(selectorEl);
    }

    // Children container
    if (hasChildren) {
      const childrenEl = document.createElement('div');
      childrenEl.className = 'ax-children';

      for (const child of node.children!) {
        childrenEl.appendChild(renderNode(child, depth + 1));
      }

      nodeEl.appendChild(childrenEl);

      // Toggle handler
      headerEl.addEventListener('click', () => {
        if (expandedNodes.has(nodeId)) {
          expandedNodes.delete(nodeId);
          nodeEl.classList.remove('expanded');
          toggleEl.textContent = '▶';
        } else {
          expandedNodes.add(nodeId);
          nodeEl.classList.add('expanded');
          toggleEl.textContent = '▼';
        }
      });
    }

    return nodeEl;
  };

  // Render all root nodes
  for (const rootNode of nodes) {
    treeEl.appendChild(renderNode(rootNode, 0));
  }

  treeContainerEl.innerHTML = '';
  treeContainerEl.appendChild(treeEl);
}

// Search functionality
function searchTree(query: string): void {
  if (!currentTree || !query.trim()) {
    if (currentTree) {
      // Re-render to clear highlights
      nodeIdCounter = 0;
      renderTree(currentTree);
    }
    return;
  }

  query = query.toLowerCase();

  // Find matching nodes
  const matchingElements: HTMLElement[] = [];
  const treeEl = treeContainerEl.querySelector('.ax-tree');
  if (!treeEl) return;

  const nodeElements = treeEl.querySelectorAll('.ax-node');
  for (const nodeEl of nodeElements) {
    const nodeData = (nodeEl as any)._nodeData as SerializedAXNode;
    if (!nodeData) continue;

    const role = nodeData.role.toLowerCase();
    const name = (nodeData.name || '').toLowerCase();
    const description = (nodeData.description || '').toLowerCase();
    const value = String(nodeData.value || '').toLowerCase();

    if (role.includes(query) || name.includes(query) || description.includes(query) || value.includes(query)) {
      matchingElements.push(nodeEl as HTMLElement);
    }
  }

  // Highlight matching nodes and expand their parents
  for (const nodeEl of matchingElements) {
    const header = nodeEl.querySelector('.ax-node-header') as HTMLElement;
    if (header) {
      header.classList.add('selected');
    }

    // Expand parent nodes
    let parent = nodeEl.parentElement;
    while (parent) {
      if (parent.classList.contains('ax-node')) {
        parent.classList.add('expanded');
        const toggle = parent.querySelector('.ax-toggle');
        if (toggle && parent.classList.contains('ax-node')) {
          // Update toggle icon
          if (parent.querySelector('.ax-children')) {
            toggle.textContent = '▼';
          }
        }
      }
      parent = parent.parentElement;
    }
  }
}

// Copy tree to clipboard as JSON
async function copyTreeToClipboard(): Promise<void> {
  if (!currentTree) {
    return;
  }

  try {
    const jsonString = JSON.stringify(currentTree.nodes, null, 2);
    await navigator.clipboard.writeText(jsonString);

    // Show feedback
    const originalText = copyBtn.innerHTML;
    copyBtn.innerHTML = '<span class="icon">✅</span> Copied!';
    copyBtn.classList.add('success');

    setTimeout(() => {
      copyBtn.innerHTML = originalText;
      copyBtn.classList.remove('success');
    }, 2000);
  } catch (error) {
    console.error('Failed to copy:', error);
    setStatus('error', 'Copy failed');

    // Show error feedback
    const originalText = copyBtn.innerHTML;
    copyBtn.innerHTML = '<span class="icon">❌</span> Failed';
    copyBtn.classList.add('error');

    setTimeout(() => {
      copyBtn.innerHTML = originalText;
      copyBtn.classList.remove('error');
    }, 2000);
  }
}

// Event listeners
getFullTreeBtn.addEventListener('click', () => getAccessibilityTree(false)); // false = show all nodes
getPartialTreeBtn.addEventListener('click', () => getAccessibilityTree(true)); // true = interesting only
refreshBtn.addEventListener('click', () => {
  if (currentTree) {
    nodeIdCounter = 0;
    renderTree(currentTree);
  }
});
copyBtn.addEventListener('click', () => copyTreeToClipboard());

searchInputEl.addEventListener('input', (e) => {
  searchTree((e.target as HTMLInputElement).value);
});

// Initialize on load
init();

export {};
