FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json tsconfig.base.json ./
COPY packages/shared-types/package.json packages/shared-types/tsconfig.json ./packages/shared-types/
COPY packages/validation/package.json packages/validation/tsconfig.json ./packages/validation/
COPY apps/backend/package.json apps/backend/tsconfig.json ./apps/backend/

RUN npm install --workspace=@autoapply/shared-types --workspace=@autoapply/validation --workspace=@autoapply/backend

COPY packages/shared-types/src ./packages/shared-types/src
COPY packages/validation/src ./packages/validation/src
COPY apps/backend/src ./apps/backend/src

RUN npm run build --workspace=@autoapply/shared-types && \
    npm run build --workspace=@autoapply/validation && \
    npm run build --workspace=@autoapply/backend

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared-types ./packages/shared-types
COPY --from=builder /app/packages/validation ./packages/validation
COPY --from=builder /app/apps/backend/package.json ./apps/backend/
COPY --from=builder /app/apps/backend/dist ./apps/backend/dist

RUN mkdir -p /app/uploads
EXPOSE 4000
CMD ["node", "apps/backend/dist/index.js"]
