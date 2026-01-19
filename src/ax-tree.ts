// Accessibility Tree processing utilities
// Based on Puppeteer's Accessibility implementation

import type { AXNode, SerializedAXNode, AXProperty } from './types';

// Internal AXNode class for tree building
class InternalAXNode {
  payload: any; // Protocol.Accessibility.AXNode
  children: InternalAXNode[] = [];

  // Cached computed properties
  #richlyEditable = false;
  #editable = false;
  #focusable = false;
  #hidden = false;
  #name: string;
  #role: string;
  #ignored: boolean;
  #cachedHasFocusableChild?: boolean;

  constructor(payload: any) {
    this.payload = payload;
    this.#name = this.payload.name?.value || this.payload.name || '';
    this.#role = this.payload.role?.value || this.payload.role || 'Unknown';
    this.#ignored = this.payload.ignored || false;

    for (const property of this.payload.properties || []) {
      if (property.name === 'editable') {
        this.#richlyEditable = property.value?.value === 'richtext';
        this.#editable = true;
      }
      if (property.name === 'focusable') {
        this.#focusable = property.value?.value === true;
      }
      if (property.name === 'hidden') {
        this.#hidden = property.value?.value === true;
      }
    }
  }

  #isPlainTextField(): boolean {
    if (this.#richlyEditable) {
      return false;
    }
    if (this.#editable) {
      return true;
    }
    return this.#role === 'textbox' || this.#role === 'searchbox';
  }

  #isTextOnlyObject(): boolean {
    const role = this.#role;
    return (
      role === 'LineBreak' ||
      role === 'text' ||
      role === 'InlineTextBox' ||
      role === 'StaticText'
    );
  }

  #hasFocusableChild(): boolean {
    if (this.#cachedHasFocusableChild === undefined) {
      this.#cachedHasFocusableChild = false;
      for (const child of this.children) {
        if (child.#focusable || child.#hasFocusableChild()) {
          this.#cachedHasFocusableChild = true;
          break;
        }
      }
    }
    return this.#cachedHasFocusableChild;
  }

  public find(predicate: (x: InternalAXNode) => boolean): InternalAXNode | null {
    if (predicate(this)) {
      return this;
    }
    for (const child of this.children) {
      const result = child.find(predicate);
      if (result) {
        return result;
      }
    }
    return null;
  }

  public isLeafNode(): boolean {
    if (!this.children.length) {
      return true;
    }

    // These types of objects may have children that we use as internal
    // implementation details, but we want to expose them as leaves to platform
    // accessibility APIs because screen readers might be confused if they find
    // any children.
    if (this.#isPlainTextField() || this.#isTextOnlyObject()) {
      return true;
    }

    // Roles whose children are only presentational according to the ARIA and
    // HTML5 Specs should be hidden from screen readers.
    switch (this.#role) {
      case 'doc-cover':
      case 'graphics-symbol':
      case 'img':
      case 'image':
      case 'Meter':
      case 'scrollbar':
      case 'slider':
      case 'separator':
      case 'progressbar':
        return true;
      default:
        break;
    }

    // Here and below: Android heuristics
    if (this.#hasFocusableChild()) {
      return false;
    }
    if (this.#focusable && this.#name) {
      return true;
    }
    if (this.#role === 'heading' && this.#name) {
      return true;
    }
    return false;
  }

  public isControl(): boolean {
    switch (this.#role) {
      case 'button':
      case 'checkbox':
      case 'ColorWell':
      case 'combobox':
      case 'DisclosureTriangle':
      case 'listbox':
      case 'menu':
      case 'menubar':
      case 'menuitem':
      case 'menuitemcheckbox':
      case 'menuitemradio':
      case 'radio':
      case 'scrollbar':
      case 'searchbox':
      case 'slider':
      case 'spinbutton':
      case 'switch':
      case 'tab':
      case 'textbox':
      case 'tree':
      case 'treeitem':
        return true;
      default:
        return false;
    }
  }

  public isInteresting(insideControl: boolean): boolean {
    const role = this.#role;
    if (role === 'Ignored' || this.#hidden || this.#ignored) {
      return false;
    }

    if (this.#focusable || this.#richlyEditable) {
      return true;
    }

    // If it's not focusable but has a control role, then it's interesting.
    if (this.isControl()) {
      return true;
    }

    // A non focusable child of a control is not interesting
    if (insideControl) {
      return false;
    }

    return this.isLeafNode() && !!this.#name;
  }

  public serialize(): SerializedAXNode {
    const properties = new Map<string, string | number | boolean>();
    for (const property of this.payload.properties || []) {
      if (property.value?.value !== undefined) {
        properties.set(property.name.toLowerCase(), property.value.value);
      }
    }
    if (this.payload.name?.value) {
      properties.set('name', this.payload.name.value);
    }
    if (this.payload.value?.value) {
      properties.set('value', this.payload.value.value);
    }
    if (this.payload.description?.value) {
      properties.set('description', this.payload.description.value);
    }

    const node: SerializedAXNode = {
      role: this.#role,
    };

    // User string properties
    const userStringProperties = [
      'name',
      'value',
      'description',
      'keyshortcuts',
      'roledescription',
      'valuetext',
    ] as const;
    for (const prop of userStringProperties) {
      if (properties.has(prop)) {
        node[prop] = properties.get(prop) as string;
      }
    }

    // Boolean properties
    const booleanProperties = [
      'disabled',
      'expanded',
      'focused',
      'modal',
      'multiline',
      'multiselectable',
      'readonly',
      'required',
      'selected',
    ] as const;
    for (const prop of booleanProperties) {
      // RootWebArea's treat focus differently than other nodes
      if (prop === 'focused' && this.#role === 'RootWebArea') {
        continue;
      }
      const value = properties.get(prop) as boolean;
      if (value) {
        node[prop] = value;
      }
    }

    // Tristate properties (checked, pressed)
    const tristateProperties = ['checked', 'pressed'] as const;
    for (const prop of tristateProperties) {
      if (properties.has(prop)) {
        const value = properties.get(prop);
        node[prop] = value === 'mixed' ? 'mixed' : value === true ? true : false;
      }
    }

    // Numerical properties
    const numericalProperties = ['level', 'valuemax', 'valuemin'] as const;
    for (const prop of numericalProperties) {
      if (properties.has(prop)) {
        node[prop] = properties.get(prop) as number;
      }
    }

    // Token properties
    const tokenProperties = ['autocomplete', 'haspopup', 'invalid', 'orientation'] as const;
    for (const prop of tokenProperties) {
      const value = properties.get(prop) as string;
      if (value && value !== 'false') {
        node[prop] = value;
      }
    }

    return node;
  }
}

// Create tree from flat array of nodes
export function createTree(payloads: any[]): InternalAXNode | null {
  const nodeById = new Map<string, InternalAXNode>();
  for (const payload of payloads) {
    nodeById.set(payload.nodeId, new InternalAXNode(payload));
  }
  for (const node of nodeById.values()) {
    for (const childId of node.payload.childIds || []) {
      const child = nodeById.get(childId);
      if (child) {
        node.children.push(child);
      }
    }
  }
  return nodeById.values().next().value || null;
}

// Collect interesting nodes
export function collectInterestingNodes(
  collection: Set<InternalAXNode>,
  node: InternalAXNode,
  insideControl: boolean
): void {
  if (node.isInteresting(insideControl)) {
    collection.add(node);
  }
  if (node.isLeafNode()) {
    return;
  }
  insideControl = insideControl || node.isControl();
  for (const child of node.children) {
    collectInterestingNodes(collection, child, insideControl);
  }
}

// Serialize tree
export function serializeTree(
  node: InternalAXNode,
  interestingNodes?: Set<InternalAXNode>
): SerializedAXNode[] {
  const children: SerializedAXNode[] = [];
  for (const child of node.children) {
    children.push(...serializeTree(child, interestingNodes));
  }

  if (interestingNodes && !interestingNodes.has(node)) {
    return children;
  }

  const serializedNode = node.serialize();
  if (children.length) {
    serializedNode.children = children;
  }
  return [serializedNode];
}

// Main snapshot function
export interface SnapshotResult {
  nodes: SerializedAXNode[];
  totalNodes: number;
  interestingNodes: number;
}

export function snapshot(
  rawTree: any[],
  interestingOnly: boolean = true
): SnapshotResult {
  const root = createTree(rawTree);
  if (!root) {
    return { nodes: [], totalNodes: 0, interestingNodes: 0 };
  }

  const totalNodes = rawTree.length;

  if (!interestingOnly) {
    const serialized = serializeTree(root);
    return {
      nodes: serialized,
      totalNodes,
      interestingNodes: totalNodes,
    };
  }

  const interestingNodes = new Set<InternalAXNode>();
  collectInterestingNodes(interestingNodes, root, false);

  const serialized = serializeTree(root, interestingNodes);

  return {
    nodes: serialized,
    totalNodes,
    interestingNodes: interestingNodes.size,
  };
}

export {};
