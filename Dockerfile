FROM mcr.microsoft.com/playwright:v1.41.1-focal

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

CMD ["npx", "playwright", "test"]
