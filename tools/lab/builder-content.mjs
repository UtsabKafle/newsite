// Builder Pack lesson content, keyed by module slug. Each module has eight chapters,
// one per unit, each with sections, vocabulary, a quiz and a diagram definition.
import python from './builder-content/python.mjs';
import web from './builder-content/web.mjs';
import robotics from './builder-content/robotics.mjs';
import ai from './builder-content/ai.mjs';
import agents from './builder-content/agents.mjs';
import aitools from './builder-content/aitools.mjs';
import blockchain from './builder-content/blockchain.mjs';

export const BUILDER_CONTENT = {
  'python-programming': python,
  'web-development': web,
  'robotics-with-esp32': robotics,
  'introduction-to-ai': ai,
  'creating-ai-agents': agents,
  'using-ai-tools': aitools,
  'blockchain-technology': blockchain,
};
