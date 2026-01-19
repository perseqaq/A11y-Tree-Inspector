// TypeScript types for Chrome Accessibility Tree
// Based on Puppeteer's Accessibility implementation

// Chrome DevTools Protocol - Accessibility Domain types
export interface AXValue {
  type?: string;
  value?: string | number | boolean | AXValue[];
  description?: string;
}

export interface AXProperty {
  name: string;
  value: AXValue;
}

export interface AXNode {
  nodeId: string;
  ignored?: boolean;
  ignoredReasons?: AXProperty[];
  role?: AXValue | string;
  name?: AXValue | string;
  description?: AXValue | string;
  value?: AXValue;
  properties?: AXProperty[];
  childIds?: string[];
  parentId?: string;
  backendDOMNodeId?: number;
  browserDOMNodeId?: number;
  frameId?: string;
}

// Serialized accessibility node (similar to Puppeteer's SerializedAXNode)
export interface SerializedAXNode {
  role: string;
  name?: string;
  value?: string | number;
  description?: string;
  keyshortcuts?: string;
  roledescription?: string;
  valuetext?: string;
  disabled?: boolean;
  expanded?: boolean;
  focused?: boolean;
  modal?: boolean;
  multiline?: boolean;
  multiselectable?: boolean;
  readonly?: boolean;
  required?: boolean;
  selected?: boolean;
  checked?: boolean | 'mixed';
  pressed?: boolean | 'mixed';
  level?: number;
  valuemin?: number;
  valuemax?: number;
  autocomplete?: string;
  haspopup?: string;
  invalid?: string;
  orientation?: string;
  children?: SerializedAXNode[];
  ignored?: boolean;

  // Node selectors for automation
  selectors?: NodeSelectors;
  backendDOMNodeId?: number;
}

export interface NodeSelectors {
  // CSS selector that uniquely identifies the element
  cssSelector?: string;
  // XPath to the element
  xpath?: string;
  // Element attributes for additional context
  attributes?: Record<string, string>;
  // Tag name
  tagName?: string;
  // Element id if present
  id?: string;
  // Element classes if present
  className?: string;
}

// Raw tree response from CDP
export interface AXTreeResponse {
  nodes: AXNode[];
}

// Snapshot options
export interface SnapshotOptions {
  interestingOnly?: boolean;
  includeIframes?: boolean;
}

// Extend chrome namespace
declare global {
  interface Window {
    chrome?: typeof chrome;
  }
}
