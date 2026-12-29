import { z } from 'zod';

// The reason the forms have their own messages is because the default ones are written for developers, for example "Too small: expected number to be >=1".
z.config({
  customError: (issue) => {
    switch (issue.code) {
      case 'invalid_type':
        if (issue.expected === 'int') return 'Use a whole number';
        return issue.expected === 'number' ? 'Use a number' : 'Required';
      case 'too_small':
        return issue.origin === 'string'
          ? `Use ${issue.minimum} or more characters`
          : `Use ${issue.minimum} or more`;
      case 'too_big':
        return issue.origin === 'string'
          ? `Use ${issue.maximum} or fewer characters`
          : `Use ${issue.maximum} or less`;
    }
  },
});
