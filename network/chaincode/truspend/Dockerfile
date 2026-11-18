# Chaincode-as-a-Service image for the TruSpend JavaScript chaincode.
# Built and started by network/truspend-network/network.sh; peers connect to it on port 9999.
FROM node:22-alpine
WORKDIR /usr/src/chaincode
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force
COPY index.js ./
COPY lib ./lib
USER node
ENV CHAINCODE_SERVER_ADDRESS=0.0.0.0:9999
EXPOSE 9999
CMD ["sh", "-c", "exec ./node_modules/.bin/fabric-chaincode-node server --chaincode-address=\"$CHAINCODE_SERVER_ADDRESS\" --chaincode-id=\"$CHAINCODE_ID\""]
