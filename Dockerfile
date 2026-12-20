FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY server ./server
USER node
ENV NODE_ENV=production PORT=3020
EXPOSE 3020
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:3020/health || exit 1
CMD ["node", "server/server.js"]
