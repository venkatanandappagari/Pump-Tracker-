# ─── Stage 1: Build ───────────────────────────────────────────────────────────
FROM maven:3.9.6-eclipse-temurin-21-alpine AS build

WORKDIR /workspace

# Copy dependency descriptors first (cache layer)
COPY pom.xml .
RUN mvn dependency:go-offline -q

# Copy source and build (skip tests — tests run in CI separately)
COPY src ./src
RUN mvn clean package -DskipTests -q

# Extract layered jar for optimised Docker layers
RUN java -Djarmode=layertools -jar target/*.jar extract --destination target/extracted

# ─── Stage 2: Runtime ─────────────────────────────────────────────────────────
FROM eclipse-temurin:21-jre-alpine AS runtime

# Non-root user for security
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

WORKDIR /app

# Import layered jar (smaller incremental rebuilds)
COPY --from=build --chown=appuser:appgroup /workspace/target/extracted/dependencies          ./
COPY --from=build --chown=appuser:appgroup /workspace/target/extracted/spring-boot-loader    ./
COPY --from=build --chown=appuser:appgroup /workspace/target/extracted/snapshot-dependencies ./
COPY --from=build --chown=appuser:appgroup /workspace/target/extracted/application           ./

USER appuser

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD wget -qO- http://localhost:8080/actuator/health | grep -q '"status":"UP"' || exit 1

ENTRYPOINT ["java", \
  "-XX:+UseContainerSupport", \
  "-XX:MaxRAMPercentage=75.0", \
  "-XX:+UseG1GC", \
  "-Djava.security.egd=file:/dev/./urandom", \
  "org.springframework.boot.loader.launch.JarLauncher"]
