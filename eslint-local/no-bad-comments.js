// The reason this local rule exists is because no published ESLint 8 plugin enforces an allow-list of comment patterns, so the project carries this one rule itself.
const ALLOW = [
  /^\s*The reason\b.*\bis because\b/,
  /^\s*eslint-(disable|enable)(-|\s|$)/,
  /^\s*@ts-(ignore|expect-error|nocheck)\b/,
  /^\s*prettier-ignore\b/,
  /^\s*istanbul\b/,
  /^\s*c8\b/,
  /^\s*\/?\s*<reference\b/,
];

module.exports = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Only allow why-comments and tool directives' },
    schema: [],
    messages: {
      bad: 'Banned comment. Allowed: "The reason ... is because ..." or a tool directive (eslint-disable, @ts-..., prettier-ignore).',
    },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.getSourceCode().getAllComments()) {
          const body = comment.value
            .split('\n')
            .map((l) => l.replace(/^\s*\*\s?/, '').replace(/^\s*\/\/+\s?/, ''))
            .join(' ')
            .trim();
          if (!ALLOW.some((re) => re.test(body))) {
            context.report({ node: comment, messageId: 'bad' });
          }
        }
      },
    };
  },
};
