// Background service worker for Chrome MV3 extension
// Uses chrome.debugger API to access Chrome DevTools Protocol's Accessibility domain
// Based on Puppeteer's Accessibility implementation

import { snapshot } from './ax-tree';

// Extension ID for debugger
const DEBUGGER_VERSION = '1.3';

// Store for active debugger targets
const activeTargets = new Map<number, chrome.tabs.Tab>();

// Attach debugger to tab
async function attachDebugger(tabId: number): Promise<void> {
  return new Promise((resolve, reject) => {
    if (chrome.debugger) {
      chrome.debugger.attach({ tabId }, DEBUGGER_VERSION, () => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
        } else {
          resolve();
        }
      });
    } else {
      reject(new Error('chrome.debugger is not available'));
    }
  });
}

// Detach debugger from tab
async function detachDebugger(tabId: number): Promise<void> {
  return new Promise((resolve, reject) => {
    if (chrome.debugger) {
      chrome.debugger.detach({ tabId }, () => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
        } else {
          resolve();
        }
      });
    } else {
      reject(new Error('chrome.debugger is not available'));
    }
  });
}

// Enable Accessibility domain
async function enableAccessibilityDomain(tabId: number): Promise<void> {
  return new Promise((resolve, reject) => {
    if (chrome.debugger) {
      chrome.debugger.sendCommand(
        { tabId },
        'Accessibility.enable',
        {},
        (result?: object) => {
          if (chrome.runtime.lastError) {
            reject(chrome.runtime.lastError);
          } else {
            resolve();
          }
        }
      );
    } else {
      reject(new Error('chrome.debugger is not available'));
    }
  });
}

// Enable DOM domain for getting selectors
async function enableDOMDomain(tabId: number): Promise<void> {
  return new Promise((resolve, reject) => {
    if (chrome.debugger) {
      chrome.debugger.sendCommand(
        { tabId },
        'DOM.enable',
        {},
        (result?: object) => {
          if (chrome.runtime.lastError) {
            reject(chrome.runtime.lastError);
          } else {
            resolve();
          }
        }
      );
    } else {
      reject(new Error('chrome.debugger is not available'));
    }
  });
}

// Get full accessibility tree using CDP (like Puppeteer does)
async function getFullAXTree(tabId: number): Promise<any> {
  return new Promise((resolve, reject) => {
    if (chrome.debugger) {
      chrome.debugger.sendCommand(
        { tabId },
        'Accessibility.getFullAXTree',
        {},
        (result?: object) => {
          if (chrome.runtime.lastError) {
            reject(chrome.runtime.lastError);
          } else {
            resolve(result);
          }
        }
      );
    } else {
      reject(new Error('chrome.debugger is not available'));
    }
  });
}

// Describe DOM node to get attributes and build selectors
async function describeNode(tabId: number, backendNodeId: number): Promise<any> {
  return new Promise((resolve, reject) => {
    if (chrome.debugger) {
      chrome.debugger.sendCommand(
        { tabId },
        'DOM.describeNode',
        { backendNodeId },
        (result?: object) => {
          if (chrome.runtime.lastError) {
            reject(chrome.runtime.lastError);
          } else {
            resolve(result);
          }
        }
      );
    } else {
      reject(new Error('chrome.debugger is not available'));
    }
  });
}

// Get the document to build absolute paths
async function getDocument(tabId: number): Promise<any> {
  return new Promise((resolve, reject) => {
    if (chrome.debugger) {
      chrome.debugger.sendCommand(
        { tabId },
        'DOM.getDocument',
        {},
        (result?: object) => {
          if (chrome.runtime.lastError) {
            reject(chrome.runtime.lastError);
          } else {
            resolve(result);
          }
        }
      );
    } else {
      reject(new Error('chrome.debugger is not available'));
    }
  });
}

// Build selectors from node description
function buildSelectors(node: any, document: any): any {
  const selectors: any = {};
  const nodeDesc = node.node;

  // Tag name
  selectors.tagName = nodeDesc.nodeName.toLowerCase();

  // Attributes
  if (nodeDesc.attributes) {
    const attrs: Record<string, string> = {};
    for (let i = 0; i < nodeDesc.attributes.length; i += 2) {
      attrs[nodeDesc.attributes[i]] = nodeDesc.attributes[i + 1];
    }
    selectors.attributes = attrs;

    // Common attributes
    if (attrs.id) {
      selectors.id = attrs.id;
    }
    if (attrs.class) {
      selectors.className = attrs.class;
    }

    // Build CSS selector
    // Priority: id > unique attributes > tag + class > tag + nth-of-type
    let cssSelector = selectors.tagName;

    if (attrs.id) {
      cssSelector = `${cssSelector}#${attrs.id.replace(/[^a-zA-Z0-9_-]/g, '\\$&')}`;
    } else {
      if (attrs.class) {
        const classes = attrs.class.split(/\s+/).filter((c: string) => c);
        if (classes.length > 0) {
          const escapedClasses = classes.map((c: string) =>
            c.replace(/[^a-zA-Z0-9_-]/g, '\\$&')
          );
          cssSelector = `${cssSelector}.${escapedClasses.join('.')}`;
        }
      }

      // Add unique attributes if available
      const uniqueAttrs = ['name', 'data-testid', 'data-test-id', 'data-cy', 'testid'];
      for (const attr of uniqueAttrs) {
        if (attrs[attr]) {
          cssSelector = `${cssSelector}[${attr}="${attrs[attr].replace(/"/g, '\\"')}"]`;
          break;
        }
      }

      // Add aria attributes as fallback
      if (attrs['aria-label']) {
        cssSelector = `${cssSelector}[aria-label="${attrs['aria-label'].replace(/"/g, '\\"')}"]`;
      } else if (attrs['aria-labelledby']) {
        cssSelector = `${cssSelector}[aria-labelledby="${attrs['aria-labelledby'].replace(/"/g, '\\"')}"]`;
      }
    }

    selectors.cssSelector = cssSelector;
  }

  return selectors;
}

// Enhance tree with selector information
async function enhanceTreeWithSelectors(
  tabId: number,
  serializedNodes: any[],
  rawNodes: any[]
): Promise<void> {
  // Enable DOM domain
  try {
    await enableDOMDomain(tabId);
    const document = await getDocument(tabId);

    // Build a map of backendNodeId to serialized nodes
    const nodeMap = new Map<number, any[]>();

    // First pass: collect all nodes with backendDOMNodeId
    const collectNodes = (nodes: any[]) => {
      for (const node of nodes) {
        // Check if this node has a corresponding raw node with backendDOMNodeId
        const rawNode = rawNodes.find((n) => n.nodeId === node._rawNodeId);
        if (rawNode?.backendDOMNodeId) {
          if (!nodeMap.has(rawNode.backendDOMNodeId)) {
            nodeMap.set(rawNode.backendDOMNodeId, []);
          }
          nodeMap.get(rawNode.backendDOMNodeId)!.push(node);
        }
        if (node.children) {
          collectNodes(node.children);
        }
      }
    };

    // Store raw node IDs in serialized nodes
    const linkRawNodes = (serialized: any[], raw: any[]) => {
      const rawMap = new Map(raw.map(n => [n.nodeId, n]));
      const link = (sNodes: any[], rNodes: any[]) => {
        let sIndex = 0;
        let rIndex = 0;
        while (sIndex < sNodes.length && rIndex < rNodes.length) {
          sNodes[sIndex]._rawNodeId = rNodes[rIndex].nodeId;
          if (sNodes[sIndex].children) {
            link(sNodes[sIndex].children, []);
          }
          sIndex++;
        }
      };
      link(serialized, raw);
    };

    // This is a simpler approach - just process nodes that have backendDOMNodeId
    // We need to match serialized nodes to raw nodes
    const processNode = (sNode: any, rNode?: any) => {
      if (rNode?.backendDOMNodeId) {
        sNode.backendDOMNodeId = rNode.backendDOMNodeId;
      }
      if (sNode.children) {
        // Match children with raw node children
        if (rNode?.childIds) {
          let childIndex = 0;
          for (const sChild of sNode.children) {
            // Find matching raw child by traversing raw nodes
            const findRawChild = (nodes: any[], childId: string): any => {
              for (const n of nodes) {
                if (n.nodeId === childId) return n;
                if (n.childIds) {
                  const found = findRawChild(n.childIds.map(id =>
                    nodes.find(x => x.nodeId === id)
                  ).filter(Boolean), childId);
                  if (found) return found;
                }
              }
              return null;
            };

            // This is complex, let's use a simpler matching by index
            const rawChild = rawNodes.find(n => n.childIds?.includes(rNode.childIds![childIndex]));
            processNode(sChild, rawChild);
            childIndex++;
          }
        } else {
          for (const sChild of sNode.children) {
            processNode(sChild, undefined);
          }
        }
      }
    };

    // Simple approach: process all serialized nodes and try to match with raw nodes
    const matchAndProcess = async () => {
      const processed = new Set<string>();

      const process = async (nodes: any[]) => {
        for (const node of nodes) {
          if (!node._processed) {
            // Find raw node by matching properties
            const rawNode = rawNodes.find(r =>
              r.backendDOMNodeId &&
              r.role?.value === node.role &&
              (!node.name || r.name?.value === node.name)
            );

            if (rawNode?.backendDOMNodeId) {
              try {
                const desc = await describeNode(tabId, rawNode.backendDOMNodeId);
                node.selectors = buildSelectors(desc, document);
                node.backendDOMNodeId = rawNode.backendDOMNodeId;
              } catch (e) {
                // Ignore errors for individual nodes
              }
            }
            node._processed = true;
          }

          if (node.children) {
            await process(node.children);
          }
        }
      };

      await process(serializedNodes);
    };

    await matchAndProcess();

    // Clean up temporary properties
    const cleanup = (nodes: any[]) => {
      for (const node of nodes) {
        delete node._processed;
        delete node._rawNodeId;
        if (node.children) {
          cleanup(node.children);
        }
      }
    };
    cleanup(serializedNodes);
  } catch (e) {
    console.error('Failed to enhance tree with selectors:', e);
  }
}

// Message handler
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const { action, tabId, interestingOnly } = message;

  switch (action) {
    case 'getAccessibilityTree': {
      const targetTabId = tabId || (sender.tab?.id as number);

      attachDebugger(targetTabId)
        .then(() => enableAccessibilityDomain(targetTabId))
        .then(() => getFullAXTree(targetTabId))
        .then(async (cdpResult) => {
          // Process the tree using Puppeteer's algorithm
          const rawNodes = (cdpResult as any)?.nodes || [];
          const snapshotResult = snapshot(rawNodes, interestingOnly !== false);

          // Enhance with selectors
          await enhanceTreeWithSelectors(targetTabId, snapshotResult.nodes, rawNodes);

          sendResponse({ success: true, data: snapshotResult });
          // Detach after getting the tree
          detachDebugger(targetTabId).catch(() => {
            // Ignore detach errors
          });
        })
        .catch((error) => {
          sendResponse({ success: false, error: (error as Error).message });
          // Try to detach on error
          detachDebugger(targetTabId).catch(() => {
            // Ignore detach errors
          });
        });

      // Return true to indicate async response
      return true;
    }

    case 'getPartialAccessibilityTree': {
      const targetTabId = tabId || (sender.tab?.id as number);

      attachDebugger(targetTabId)
        .then(() => enableAccessibilityDomain(targetTabId))
        .then(() => getFullAXTree(targetTabId))
        .then(async (cdpResult) => {
          // Process the tree - partial still uses full tree but with interestingOnly=true
          const rawNodes = (cdpResult as any)?.nodes || [];
          const snapshotResult = snapshot(rawNodes, true);

          // Enhance with selectors
          await enhanceTreeWithSelectors(targetTabId, snapshotResult.nodes, rawNodes);

          sendResponse({ success: true, data: snapshotResult });
          detachDebugger(targetTabId).catch(() => {});
        })
        .catch((error) => {
          sendResponse({ success: false, error: (error as Error).message });
          detachDebugger(targetTabId).catch(() => {});
        });

      return true;
    }

    default:
      sendResponse({ success: false, error: 'Unknown action' });
      return false;
  }
});

// Clean up debugger on extension unload
chrome.runtime.onSuspend.addListener(() => {
  activeTargets.forEach((tab, tabId) => {
    detachDebugger(tabId).catch(() => {
      // Ignore errors during cleanup
    });
  });
  activeTargets.clear();
});

// Clean up when tab is closed
chrome.tabs.onRemoved.addListener((tabId) => {
  if (activeTargets.has(tabId)) {
    detachDebugger(tabId).catch(() => {
      // Ignore errors
    });
    activeTargets.delete(tabId);
  }
});

export {};
