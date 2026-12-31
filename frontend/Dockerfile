FROM node:24-alpine AS build

WORKDIR /app

COPY package.json yarn.lock /app/
RUN yarn --frozen-lockfile
COPY . /app
RUN yarn build


FROM nginx:stable-alpine AS final

ENV CONTAINER_ENV_VAR_API_URL="http://localhost:3001"

RUN apk add jq bash --no-cache
COPY .docker /docker
# may consider just specifying additional nginx config, instead of replacing the whole file
COPY .docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /var/www

ENTRYPOINT [ "/docker/docker-entrypoint.sh" ]
EXPOSE 80
