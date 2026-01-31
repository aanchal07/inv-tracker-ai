# Learning Distributed Systems with Docker

This guide shows how to learn distributed systems concepts using your Investment Tracker application on a single machine with Docker.

## Table of Contents
1. [Database Replication](#1-database-replication)
2. [Load Balancing](#2-load-balancing)
3. [Horizontal Scaling](#3-horizontal-scaling)
4. [Database Sharding/Partitioning](#4-database-shardingpartitioning)
5. [Caching Layer](#5-caching-layer-redis)
6. [Message Queue](#6-message-queue-async-processing)
7. [Service Discovery](#7-service-discovery)
8. [Monitoring & Observability](#8-monitoring--observability)
9. [Circuit Breaker Pattern](#9-circuit-breaker--resilience)
10. [Microservices Architecture](#10-microservices-architecture)

---

## 1. Database Replication

Learn how databases replicate data for high availability and read scalability.

### **Concept**: PostgreSQL Master-Replica Setup

Create `docker-compose.replication.yml`:

```yaml
services:
  # Master Database (Read/Write)
  postgres-master:
    image: postgres:14-alpine
    container_name: postgres-master
    environment:
      POSTGRES_DB: postgres
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: lt1996
      POSTGRES_REPLICATION_MODE: master
      POSTGRES_REPLICATION_USER: replicator
      POSTGRES_REPLICATION_PASSWORD: repl_password
    ports:
      - "5432:5432"
    volumes:
      - postgres_master_data:/var/lib/postgresql/data
      - ./scripts/setup-replication.sh:/docker-entrypoint-initdb.d/setup-replication.sh
    command: |
      postgres
      -c wal_level=replica
      -c max_wal_senders=3
      -c max_replication_slots=3
    networks:
      - db-network

  # Replica Database 1 (Read-Only)
  postgres-replica-1:
    image: postgres:14-alpine
    container_name: postgres-replica-1
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: lt1996
      PGUSER: replicator
      PGPASSWORD: repl_password
    ports:
      - "5433:5432"
    depends_on:
      - postgres-master
    command: |
      bash -c "
      until pg_basebackup --pgdata=/var/lib/postgresql/data -R --slot=replication_slot_1 --host=postgres-master --port=5432
      do
        echo 'Waiting for master to be ready...'
        sleep 1s
      done
      echo 'Backup done, starting replica...'
      postgres
      "
    networks:
      - db-network

  # Replica Database 2 (Read-Only)
  postgres-replica-2:
    image: postgres:14-alpine
    container_name: postgres-replica-2
    ports:
      - "5434:5432"
    depends_on:
      - postgres-master
    networks:
      - db-network

volumes:
  postgres_master_data:
  postgres_replica_1_data:
  postgres_replica_2_data:

networks:
  db-network:
    driver: bridge
```

### **What You'll Learn**:
- Write-Ahead Logging (WAL)
- Streaming replication
- Replication lag
- Read replicas for scaling reads
- Failover scenarios

### **Try It**:
```bash
# Start replication setup
docker compose -f docker-compose.replication.yml up -d

# Write to master
docker exec -it postgres-master psql -U postgres -c "CREATE TABLE test (id INT, value TEXT);"
docker exec -it postgres-master psql -U postgres -c "INSERT INTO test VALUES (1, 'master data');"

# Read from replica (should see the same data)
docker exec -it postgres-replica-1 psql -U postgres -c "SELECT * FROM test;"

# Try to write to replica (should fail - read-only)
docker exec -it postgres-replica-1 psql -U postgres -c "INSERT INTO test VALUES (2, 'replica data');"
```

---

## 2. Load Balancing

Learn how to distribute traffic across multiple backend instances.

### **Setup: Nginx as Load Balancer**

Create `nginx-lb.conf`:

```nginx
upstream backend_cluster {
    # Load balancing algorithms you can try:
    # 1. Round-robin (default)
    # 2. least_conn; (least connections)
    # 3. ip_hash; (sticky sessions)
    # 4. least_time; (Nginx Plus only)

    least_conn;  # Route to server with least connections

    server backend-1:3000 max_fails=3 fail_timeout=30s;
    server backend-2:3000 max_fails=3 fail_timeout=30s;
    server backend-3:3000 max_fails=3 fail_timeout=30s;

    # Health check configuration
    keepalive 32;
}

server {
    listen 80;

    location /api/ {
        proxy_pass http://backend_cluster;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Backend-Server $upstream_addr;

        # Health check
        proxy_next_upstream error timeout http_502 http_503 http_504;

        # Timeouts
        proxy_connect_timeout 5s;
        proxy_send_timeout 10s;
        proxy_read_timeout 10s;
    }
}
```

Add to `docker-compose.yml`:

```yaml
services:
  # Nginx Load Balancer
  nginx-lb:
    image: nginx:alpine
    container_name: nginx-lb
    ports:
      - "8080:80"
    volumes:
      - ./nginx-lb.conf:/etc/nginx/conf.d/default.conf:ro
    depends_on:
      - backend-1
      - backend-2
      - backend-3
    networks:
      - app-network

  # Backend Instance 1
  backend-1:
    build: ./backend-java
    container_name: backend-1
    environment:
      SERVER_PORT: 3000
      INSTANCE_ID: backend-1
    networks:
      - app-network

  # Backend Instance 2
  backend-2:
    build: ./backend-java
    container_name: backend-2
    environment:
      SERVER_PORT: 3000
      INSTANCE_ID: backend-2
    networks:
      - app-network

  # Backend Instance 3
  backend-3:
    build: ./backend-java
    container_name: backend-3
    environment:
      SERVER_PORT: 3000
      INSTANCE_ID: backend-3
    networks:
      - app-network

networks:
  app-network:
    driver: bridge
```

### **What You'll Learn**:
- Round-robin load balancing
- Least connections algorithm
- Sticky sessions (ip_hash)
- Health checks and failover
- Connection pooling

### **Try It**:
```bash
# Start load balanced setup
docker compose up -d

# Make requests and see which backend handles them
for i in {1..10}; do
  curl -s http://localhost:8080/api/health | jq
  sleep 0.5
done

# Stop one backend and see traffic redistributed
docker stop backend-2
curl http://localhost:8080/api/health

# Monitor load distribution
docker logs nginx-lb -f
```

---

## 3. Horizontal Scaling

Scale your backend dynamically.

```yaml
services:
  backend:
    build: ./backend-java
    # Don't specify container_name - allows multiple instances
    environment:
      SERVER_PORT: 3000
    deploy:
      replicas: 5  # Run 5 instances
      restart_policy:
        condition: on-failure
        max_attempts: 3
    networks:
      - app-network
```

### **Commands**:
```bash
# Scale up to 10 instances
docker compose up -d --scale backend=10

# Scale down to 3 instances
docker compose up -d --scale backend=3

# View all instances
docker compose ps

# Check resource usage
docker stats
```

### **What You'll Learn**:
- Horizontal vs vertical scaling
- Stateless service design
- Resource allocation
- Auto-scaling concepts

---

## 4. Database Sharding/Partitioning

Split data across multiple databases by key ranges.

```yaml
services:
  # Shard 1: Assets A-M
  postgres-shard-1:
    image: postgres:14-alpine
    container_name: postgres-shard-1
    environment:
      POSTGRES_DB: portfolio_shard_1
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: lt1996
    ports:
      - "5432:5432"

  # Shard 2: Assets N-Z
  postgres-shard-2:
    image: postgres:14-alpine
    container_name: postgres-shard-2
    environment:
      POSTGRES_DB: portfolio_shard_2
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: lt1996
    ports:
      - "5433:5432"

  # Routing Service
  shard-router:
    build: ./shard-router
    container_name: shard-router
    environment:
      SHARD_1_URL: jdbc:postgresql://postgres-shard-1:5432/portfolio_shard_1
      SHARD_2_URL: jdbc:postgresql://postgres-shard-2:5432/portfolio_shard_2
    depends_on:
      - postgres-shard-1
      - postgres-shard-2
```

### **Sharding Logic Example** (Java):

```java
public class ShardRouter {
    private final DataSource shard1;
    private final DataSource shard2;

    public DataSource getShardForAsset(String assetName) {
        // Hash-based sharding
        int hash = assetName.hashCode();
        return (hash % 2 == 0) ? shard1 : shard2;
    }

    public List<Asset> getAllAssets() {
        // Query all shards and merge results
        List<Asset> allAssets = new ArrayList<>();
        allAssets.addAll(queryAssets(shard1));
        allAssets.addAll(queryAssets(shard2));
        return allAssets;
    }
}
```

### **What You'll Learn**:
- Horizontal partitioning
- Shard key selection
- Cross-shard queries
- Resharding challenges
- Consistent hashing

---

## 5. Caching Layer (Redis)

Add caching to reduce database load.

```yaml
services:
  # Redis Cache
  redis:
    image: redis:7-alpine
    container_name: redis-cache
    ports:
      - "6379:6379"
    command: redis-server --maxmemory 256mb --maxmemory-policy allkeys-lru
    networks:
      - app-network

  # Redis Sentinel (for HA)
  redis-sentinel:
    image: redis:7-alpine
    container_name: redis-sentinel
    command: redis-sentinel /etc/redis/sentinel.conf
    depends_on:
      - redis
    networks:
      - app-network
```

### **Spring Boot Integration**:

```java
// Add to pom.xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-data-redis</artifactId>
</dependency>

// Enable caching
@Configuration
@EnableCaching
public class CacheConfig {
    @Bean
    public RedisCacheManager cacheManager(RedisConnectionFactory factory) {
        return RedisCacheManager.builder(factory)
            .cacheDefaults(RedisCacheConfiguration.defaultCacheConfig()
                .entryTtl(Duration.ofMinutes(10)))
            .build();
    }
}

// Use caching
@Service
public class PortfolioService {
    @Cacheable(value = "portfolio-summary", key = "#userId")
    public PortfolioSummary getSummary(String userId) {
        // This will be cached for 10 minutes
        return calculateSummary();
    }

    @CacheEvict(value = "portfolio-summary", key = "#userId")
    public void updatePortfolio(String userId, Asset asset) {
        // This clears the cache
        save(asset);
    }
}
```

### **What You'll Learn**:
- Cache-aside pattern
- Write-through vs write-back caching
- Cache invalidation strategies
- TTL (Time To Live)
- Cache stampede prevention
- Redis Sentinel for high availability

---

## 6. Message Queue (Async Processing)

Use RabbitMQ or Kafka for asynchronous task processing.

```yaml
services:
  # RabbitMQ Message Broker
  rabbitmq:
    image: rabbitmq:3-management-alpine
    container_name: rabbitmq
    ports:
      - "5672:5672"   # AMQP protocol
      - "15672:15672" # Management UI
    environment:
      RABBITMQ_DEFAULT_USER: admin
      RABBITMQ_DEFAULT_PASS: admin
    networks:
      - app-network

  # Apache Kafka (alternative)
  kafka:
    image: confluentinc/cp-kafka:latest
    container_name: kafka
    ports:
      - "9092:9092"
    environment:
      KAFKA_BROKER_ID: 1
      KAFKA_ZOOKEEPER_CONNECT: zookeeper:2181
      KAFKA_ADVERTISED_LISTENERS: PLAINTEXT://kafka:9092
    depends_on:
      - zookeeper
    networks:
      - app-network

  zookeeper:
    image: confluentinc/cp-zookeeper:latest
    container_name: zookeeper
    environment:
      ZOOKEEPER_CLIENT_PORT: 2181
    networks:
      - app-network

  # Worker Service (processes background jobs)
  worker:
    build: ./backend-java
    container_name: portfolio-worker
    environment:
      SPRING_PROFILES_ACTIVE: worker
      RABBITMQ_HOST: rabbitmq
    depends_on:
      - rabbitmq
    networks:
      - app-network
```

### **Use Case: Async Portfolio Calculations**

```java
// Producer (Backend API)
@Service
public class PortfolioService {
    @Autowired
    private RabbitTemplate rabbitTemplate;

    public void triggerXirrCalculation(String assetId) {
        // Send message to queue instead of blocking
        rabbitTemplate.convertAndSend("portfolio.queue",
            new XirrCalculationTask(assetId));
    }
}

// Consumer (Worker Service)
@Component
public class XirrWorker {
    @RabbitListener(queues = "portfolio.queue")
    public void processXirrCalculation(XirrCalculationTask task) {
        // Heavy calculation happens asynchronously
        double xirr = calculateXirr(task.getAssetId());
        saveResult(xirr);
    }
}
```

### **What You'll Learn**:
- Async processing patterns
- Pub/Sub messaging
- Message durability
- Dead letter queues
- At-least-once vs exactly-once delivery
- Event-driven architecture

---

## 7. Service Discovery

Use Consul or etcd for dynamic service registration.

```yaml
services:
  # Consul Service Discovery
  consul:
    image: consul:latest
    container_name: consul
    ports:
      - "8500:8500"   # HTTP API & Web UI
      - "8600:8600"   # DNS
    command: agent -server -ui -bootstrap-expect=1 -client=0.0.0.0
    networks:
      - app-network

  # Backend registers itself with Consul
  backend:
    build: ./backend-java
    environment:
      SPRING_CLOUD_CONSUL_HOST: consul
      SPRING_CLOUD_CONSUL_PORT: 8500
      SPRING_APPLICATION_NAME: portfolio-service
    depends_on:
      - consul
    networks:
      - app-network
```

### **What You'll Learn**:
- Dynamic service registration
- Health checks
- Service mesh concepts
- DNS-based discovery
- Client-side vs server-side load balancing

---

## 8. Monitoring & Observability

Add Prometheus, Grafana, and Jaeger for monitoring.

```yaml
services:
  # Prometheus (Metrics Collection)
  prometheus:
    image: prom/prometheus:latest
    container_name: prometheus
    ports:
      - "9090:9090"
    volumes:
      - ./prometheus.yml:/etc/prometheus/prometheus.yml:ro
    command:
      - '--config.file=/etc/prometheus/prometheus.yml'
    networks:
      - monitoring

  # Grafana (Visualization)
  grafana:
    image: grafana/grafana:latest
    container_name: grafana
    ports:
      - "3001:3000"
    environment:
      GF_SECURITY_ADMIN_PASSWORD: admin
    depends_on:
      - prometheus
    networks:
      - monitoring

  # Jaeger (Distributed Tracing)
  jaeger:
    image: jaegertracing/all-in-one:latest
    container_name: jaeger
    ports:
      - "16686:16686"  # UI
      - "6831:6831/udp"  # Agent
    networks:
      - monitoring

  # Elasticsearch (Log Aggregation)
  elasticsearch:
    image: elasticsearch:8.11.0
    container_name: elasticsearch
    environment:
      - discovery.type=single-node
      - "ES_JAVA_OPTS=-Xms512m -Xmx512m"
    ports:
      - "9200:9200"
    networks:
      - monitoring

  # Kibana (Log Visualization)
  kibana:
    image: kibana:8.11.0
    container_name: kibana
    ports:
      - "5601:5601"
    depends_on:
      - elasticsearch
    networks:
      - monitoring

networks:
  monitoring:
    driver: bridge
```

Create `prometheus.yml`:
```yaml
global:
  scrape_interval: 15s

scrape_configs:
  - job_name: 'portfolio-backend'
    metrics_path: '/actuator/prometheus'
    static_configs:
      - targets: ['backend:3000']

  - job_name: 'postgres'
    static_configs:
      - targets: ['postgres-exporter:9187']
```

### **What You'll Learn**:
- Metrics collection (RED/USE methods)
- Distributed tracing
- Log aggregation (ELK stack)
- Alerting and dashboards
- SLOs, SLIs, SLAs

---

## 9. Circuit Breaker & Resilience

Handle failures gracefully with Resilience4j.

```java
// Add to pom.xml
<dependency>
    <groupId>io.github.resilience4j</groupId>
    <artifactId>resilience4j-spring-boot3</artifactId>
    <version>2.1.0</version>
</dependency>

// Configuration
@Configuration
public class ResilienceConfig {
    @Bean
    public CircuitBreakerRegistry circuitBreakerRegistry() {
        CircuitBreakerConfig config = CircuitBreakerConfig.custom()
            .slidingWindowSize(10)
            .failureRateThreshold(50)
            .waitDurationInOpenState(Duration.ofSeconds(30))
            .build();
        return CircuitBreakerRegistry.of(config);
    }
}

// Usage
@Service
public class ExternalApiService {
    @CircuitBreaker(name = "externalApi", fallbackMethod = "fallback")
    @Retry(name = "externalApi", fallbackMethod = "fallback")
    @RateLimiter(name = "externalApi")
    public StockPrice getStockPrice(String ticker) {
        return externalApi.fetchPrice(ticker);
    }

    public StockPrice fallback(String ticker, Exception e) {
        // Return cached price or default value
        return getCachedPrice(ticker);
    }
}
```

### **What You'll Learn**:
- Circuit breaker pattern
- Bulkhead pattern
- Rate limiting
- Retry strategies with backoff
- Fallback mechanisms
- Chaos engineering concepts

---

## 10. Microservices Architecture

Break your monolith into microservices.

```yaml
services:
  # API Gateway
  api-gateway:
    image: kong:latest
    ports:
      - "8000:8000"  # Proxy
      - "8001:8001"  # Admin API
    networks:
      - microservices

  # Asset Management Service
  asset-service:
    build: ./services/asset-service
    environment:
      SERVICE_NAME: asset-service
      DB_HOST: postgres-assets
    networks:
      - microservices

  # Portfolio Calculation Service
  portfolio-service:
    build: ./services/portfolio-service
    environment:
      SERVICE_NAME: portfolio-service
      DB_HOST: postgres-portfolio
    networks:
      - microservices

  # User Service
  user-service:
    build: ./services/user-service
    environment:
      SERVICE_NAME: user-service
      DB_HOST: postgres-users
    networks:
      - microservices

  # Notification Service
  notification-service:
    build: ./services/notification-service
    environment:
      SERVICE_NAME: notification-service
      SMTP_HOST: mailhog
    networks:
      - microservices

networks:
  microservices:
    driver: bridge
```

### **What You'll Learn**:
- Service boundaries
- Inter-service communication (REST vs gRPC vs messaging)
- Data consistency patterns (Saga pattern)
- API Gateway pattern
- Service mesh (Istio, Linkerd)
- Domain-Driven Design

---

## Hands-On Learning Path

### **Week 1-2: Basics**
1. Start with load balancing (simplest)
2. Add caching layer with Redis
3. Horizontal scaling experiments

### **Week 3-4: Intermediate**
4. Database replication (master-slave)
5. Message queue for async processing
6. Basic monitoring with Prometheus/Grafana

### **Week 5-6: Advanced**
7. Database sharding
8. Service discovery with Consul
9. Distributed tracing with Jaeger

### **Week 7-8: Expert**
10. Circuit breakers and resilience patterns
11. Microservices decomposition
12. Chaos engineering experiments

---

## Learning Resources

### **Commands to Monitor Your Distributed System**

```bash
# View all containers and their resource usage
docker stats

# View network connections
docker network inspect invtracker-network

# View logs from multiple services
docker compose logs -f backend-1 backend-2 backend-3

# Simulate failures (chaos engineering)
docker pause backend-2
docker unpause backend-2
docker stop backend-1

# Load testing
ab -n 10000 -c 100 http://localhost:8080/api/health

# Database replication lag
docker exec postgres-replica-1 psql -U postgres -c "SELECT now() - pg_last_xact_replay_timestamp() AS replication_lag;"
```

### **Useful Tools**

- **k6** - Load testing
- **Apache JMeter** - Performance testing
- **Docker Compose** - Local orchestration
- **Locust** - Python-based load testing
- **Chaos Toolkit** - Chaos engineering

---

## Cost Analysis: Local vs Cloud

| Component | Local (Free) | AWS (Monthly) |
|-----------|--------------|---------------|
| 3 Backend instances | Free | ~$150 (3 x t3.medium) |
| Load balancer | Free | ~$20 (ALB) |
| Database replication | Free | ~$100 (RDS Multi-AZ) |
| Redis cache | Free | ~$50 (ElastiCache) |
| Monitoring | Free | ~$30 (CloudWatch) |
| **Total** | **$0** | **~$350/month** |

**You save $350/month by learning locally!**

---

## Next Steps

1. **Start Simple**: Begin with load balancing (see Section 2)
2. **Add One Concept at a Time**: Don't try everything at once
3. **Break Things**: Intentionally cause failures to learn
4. **Monitor Everything**: Use logs, metrics, and traces
5. **Read Papers**: Check out "Designing Data-Intensive Applications" by Martin Kleppmann

---

## Summary

Docker lets you simulate a complete distributed system on your laptop:

✅ **Database Replication** - Master-slave, multi-master
✅ **Load Balancing** - Nginx, HAProxy
✅ **Horizontal Scaling** - Multiple service instances
✅ **Caching** - Redis, Memcached
✅ **Message Queues** - RabbitMQ, Kafka
✅ **Service Discovery** - Consul, etcd
✅ **Monitoring** - Prometheus, Grafana, Jaeger
✅ **Resilience** - Circuit breakers, retries
✅ **Microservices** - API gateway, service mesh

**All running on your local machine for FREE!** 🎉

This is actually **better** than cloud for learning because:
- Instant feedback
- No costs
- Full control
- Can break things without consequences
- Easy to experiment

Start with one concept, master it, then move to the next. Your current Investment Tracker is the perfect playground!
