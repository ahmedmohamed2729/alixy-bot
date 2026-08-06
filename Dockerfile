FROM node:18-slim

# Install system dependencies
RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy package files first for better caching
COPY package.json ./

# Install dependencies
RUN npm install --production

# Copy all project files
COPY . .

# Expose port for keep-alive
EXPOSE 3000

# Start the bot
CMD ["node", "index.js"]
