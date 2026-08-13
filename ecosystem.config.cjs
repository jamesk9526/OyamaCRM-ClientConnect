module.exports = {
  apps: [{
    name: 'oyama-client-connect-api',
    script: './dist-server/server/index.js',
    instances: 1,
    exec_mode: 'fork',
    autorestart: true,
    max_memory_restart: '500M',
    kill_timeout: 10000,
    env_production: { NODE_ENV: 'production' }
  }]
}
