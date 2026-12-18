FROM node:22-alpine
WORKDIR /app
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

USER appuser
EXPOSE 3000
CMD ["npm", "start"]
