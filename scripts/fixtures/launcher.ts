// Stands in for a package-manager launcher: starts the real server as a child process and waits for it.
const server = Bun.spawn(['bun', '-e', 'setInterval(() => {}, 1000)'], { stdio: ['ignore', 'ignore', 'ignore'] });
console.log(`server-pid ${server.pid}`);
await server.exited;
