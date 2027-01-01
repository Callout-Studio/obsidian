# What GitHub's ubuntu-latest gives the stories: Ubuntu 24.04, Node 24, and what Obsidian needs to
# open a window. Built and started by scripts/run-stories.mjs.
FROM node:24-bookworm-slim AS node
FROM ubuntu:24.04
ENV DEBIAN_FRONTEND=noninteractive DISPLAY=:99
RUN apt-get update -q && apt-get install -yq --no-install-recommends \
      xvfb herbstluftwm dbus dbus-x11 ca-certificates curl git unzip procps \
      libgtk-3-0t64 libnss3 libgbm1 libasound2t64 libxss1 libxtst6 libsecret-1-0 libnotify4 \
      libgl1 libglx-mesa0 libgl1-mesa-dri libegl1 xdg-utils \
      fonts-dejavu-core fonts-liberation fonts-noto-color-emoji \
    && rm -rf /var/lib/apt/lists/*
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx \
    && useradd -m runner \
    && mkdir -p /work /home/runner/.cache/callout-studio-obsidian \
    && chown -R runner /work /home/runner
USER runner
WORKDIR /work
COPY --chown=runner package.json package-lock.json ./
COPY --chown=runner e2e/package.json e2e/package-lock.json e2e/.npmrc e2e/
RUN npm ci --ignore-scripts && npm rebuild esbuild && npm --prefix e2e ci
# The plugin and the stories, as they were when the run began.
COPY --chown=runner . .
ENTRYPOINT ["bash", "e2e/docker/stories.sh"]
