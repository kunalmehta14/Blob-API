FROM node:22-alpine AS build
# To saved the packaged docker image to the respective Github repo.
LABEL org.opencontainers.image.source https://github.com/kunalmehta14/Blob-API
WORKDIR /opt/app
COPY ./app/package*.json ./
RUN npm i --verbose
COPY ./app .
RUN npx tsc && npm prune --omit=dev

FROM node:22-alpine
WORKDIR /opt/app
COPY --from=build /opt/app/package*.json ./
COPY --from=build /opt/app/node_modules ./node_modules
COPY --from=build /opt/app/build ./build
RUN ln -sf /proc/1/fd/1 /var/log/info.log \
 && ln -sf /proc/1/fd/2 /var/log/error.log
USER node
EXPOSE 80
CMD ["node", "build/app.js"]