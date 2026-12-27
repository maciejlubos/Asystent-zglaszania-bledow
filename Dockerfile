FROM node:22-alpine
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
WORKDIR /app
COPY index.html admin.html login.html ./
COPY css css
COPY js js
COPY server server
USER node
CMD ["node", "server/server.js"]
