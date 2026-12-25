// The reason this local rule exists is because no published ESLint 8 plugin bans page.goto targets by value, so the project carries this one rule itself.
module.exports = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Ban page.goto() except the home path; navigate by clicking links and buttons',
    },
    schema: [],
    messages: {
      bad: 'Banned page.goto(). Only page.goto("/") is allowed. Navigate by clicking.',
    },
  },
  create(context) {
    return {
      CallExpression(node) {
        const callee = node.callee;
        if (
          callee.type !== 'MemberExpression' ||
          callee.computed ||
          callee.property.type !== 'Identifier' ||
          callee.property.name !== 'goto'
        ) {
          return;
        }
        const arg = node.arguments[0];
        if (
          arg &&
          arg.type === 'Literal' &&
          typeof arg.value === 'string' &&
          arg.value === '/'
        ) {
          return;
        }
        context.report({ node, messageId: 'bad' });
      },
    };
  },
};
