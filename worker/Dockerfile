FROM golang:1.23-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -o /worker .

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /worker /worker
EXPOSE 9090
USER nonroot:nonroot
ENTRYPOINT ["/worker"]
