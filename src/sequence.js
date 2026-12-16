// Shared by the file:// editor and Node. No DOM, network or runtime dependencies.
(function (root) {
  'use strict';

  class SequenceError extends Error {
    constructor(line, code) {
      super('Line ' + line + ' · ' + code);
      this.line = line;
      this.code = code;
    }
  }

  function parse(source) {
    const participants = new Map();
    const messages = [];
    const lines = source.replace(/\r\n?/g, '\n').split('\n');
    let header = false;

    for (const [index, raw] of lines.entries()) {
      const line = raw.trim();
      const fail = code => { throw new SequenceError(index + 1, code); };
      if (!line || line.startsWith('%%')) continue;
      if (/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/.test(line)) fail('Invalid character');
      if (!header) {
        if (line !== 'sequenceDiagram') fail('Start with sequenceDiagram');
        header = true;
        continue;
      }
      if (line === 'autonumber') continue;

      function add(id, name = id, actor = false, declared = false) {
        if (participants.has(id) && !declared) return;
        if (participants.get(id)?.declared) fail('Duplicate participant');
        if (Array.from(name).length > 24) fail('Name exceeds 24 characters');
        participants.set(id, {id, name, actor, declared});
        if (participants.size > 6) fail('Use at most 6 participants');
      }

      const declaration = /^(participant|actor)\s+([\p{L}\p{N}_.-]+)(?:\s+as\s+(.+))?$/u.exec(line);
      if (declaration) {
        add(declaration[2], declaration[3], declaration[1] === 'actor', true);
        continue;
      }

      const msg = /^([\p{L}\p{N}_.-]+?)\s*(--?>>?)\s*([+-]?)([\p{L}\p{N}_.-]+)\s*:\s*(.+)$/u.exec(line);
      if (!msg || !msg[5].trim()) fail('Expected A->>B: message');
      const [, from, arrow, , to, text] = msg;
      add(from);
      add(to);
      if (Array.from(text).length > 100) fail('Message exceeds 100 characters');
      messages.push({from, to, text, dashed: arrow.startsWith('--'), line: index + 1});
      if (messages.length > 40) fail('Use at most 40 messages');
    }
    if (!messages.length) throw new SequenceError(lines.length, 'Add a message');
    return {nodes: [...participants.values()], messages};
  }

  const api = {parse, SequenceError};
  if (typeof module === 'object') module.exports = api;
  else root.Sequence = api;
})(globalThis);
