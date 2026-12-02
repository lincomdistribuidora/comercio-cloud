'use strict'

if (typeof globalThis.DOMException !== 'function') {
  throw new Error('Órbita requires the native DOMException available in Node.js 22+.');
}

module.exports = globalThis.DOMException;
