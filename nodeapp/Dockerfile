FROM node:22-alpine
# To saved the packaged docker image to the respective Github repo.
LABEL org.opencontainers.image.source https://github.com/kunalmehta14/Blob-API
WORKDIR /opt/app
COPY ./app/package*.json ./
RUN npm i
RUN npm install -D typescript
# Copy the rest of your application source code
COPY ./app .
RUN npx tsc
# Run as the built-in non-root 'node' user for security
USER root
RUN ln -sf /proc/1/fd/1 /var/log/info.log
RUN ln -sf /proc/1/fd/1 /var/log/error.log
# Expose the port your app listens on
EXPOSE 80
# Start the application directly with node
CMD ["node", "build/app.js"]
