const pino = require('pino');
const env = require('./env');

const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : 'info',

  // Never let tokens or cookies reach the logs. `censor` belongs inside `redact`.
  redact: {
    paths: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
    censor: '[REDACTED]',
  },

  // Readable, coloured logs in development only. pino-pretty is a devDependency,
  // so production keeps fast JSON logs. The spread goes INSIDE this options object.
  ...(env.NODE_ENV === 'development' && {
    transport: { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:HH:MM:ss', singleLine: true, ignore: 'pid,hostname' } },
  }),
});

module.exports = logger;
