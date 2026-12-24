FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json tsconfig.base.json ./
COPY packages/shared-types/package.json packages/shared-types/tsconfig.json ./packages/shared-types/
COPY packages/validation/package.json packages/validation/tsconfig.json ./packages/validation/
COPY apps/dashboard/package.json apps/dashboard/tsconfig.json apps/dashboard/vite.config.ts apps/dashboard/tailwind.config.ts apps/dashboard/postcss.config.js apps/dashboard/index.html ./apps/dashboard/

RUN npm install --workspace=@autoapply/shared-types --workspace=@autoapply/validation --workspace=@autoapply/dashboard

COPY packages/shared-types/src ./packages/shared-types/src
COPY packages/validation/src ./packages/validation/src
COPY apps/dashboard/src ./apps/dashboard/src

RUN npm run build --workspace=@autoapply/shared-types && \
    npm run build --workspace=@autoapply/validation && \
    npm run build --workspace=@autoapply/dashboard

FROM nginx:1.27-alpine
COPY --from=builder /app/apps/dashboard/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
