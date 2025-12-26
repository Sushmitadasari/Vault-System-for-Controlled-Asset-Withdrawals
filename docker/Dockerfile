FROM node:18-alpine

# Install git (required for some npm packages)
RUN apk add --no-cache git

# Set working directory
WORKDIR /app
#

# Copy package files
COPY package.json package-lock.json* ./

# Install dependencies
RUN npm install

# Copy project files
COPY . .

# Create deployment info directory
RUN mkdir -p /app/logs

# Set permissions for entrypoint script
COPY docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

# Expose port for potential HTTP server
EXPOSE 3000

# Use entrypoint script
ENTRYPOINT ["/entrypoint.sh"]
