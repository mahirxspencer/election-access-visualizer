# Build the executable jar in a Maven image, then copy only the jar into a JRE image.
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build

# Resolve dependencies in their own layer so editing the sources does not download them again.
COPY pom.xml .
RUN mvn -B dependency:go-offline

COPY src ./src
RUN mvn -B -DskipTests package

FROM eclipse-temurin:21-jre
WORKDIR /app

# The API only reads from MongoDB, so it has no reason to run as root.
RUN useradd --system --uid 10001 --user-group --no-create-home --home-dir /app app

# The Spring Boot plugin leaves the repackaged jar beside the original .jar.original file.
COPY --from=build --chown=app:app /build/target/server-*.jar /app/app.jar

USER app
EXPOSE 8080

# Render and similar hosts inject the port to listen on as PORT; 8080 is the local default.
# The 2,076,913-document voter collection is not cached, but the two derived views are, so the
# heap needs room for them plus request buffers.
ENTRYPOINT ["sh", "-c", "exec java -XX:MaxRAMPercentage=60 -jar /app/app.jar --server.port=${PORT:-8080}"]
