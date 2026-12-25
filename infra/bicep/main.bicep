// Harness on Azure Container Apps: web app + scheduler worker + Azure Cache
// for Redis + Log Analytics. Supabase stays the database and auth provider.

targetScope = 'resourceGroup'

@description('Short name prefix for all resources.')
@minLength(3)
@maxLength(10)
param namePrefix string = 'harness'

param location string = resourceGroup().location

@description('Web app container image.')
param webImage string = 'ghcr.io/natwarupadhyay/agent-harness:latest'

@description('Scheduler worker container image.')
param workerImage string = 'ghcr.io/natwarupadhyay/agent-harness-worker:latest'

@description('Supabase project URL.')
param supabaseUrl string

@description('Supabase publishable (anon) key.')
param supabasePublishableKey string

@description('Shared secret between the worker and the app.')
@secure()
param schedulerSecret string

var suffix = uniqueString(resourceGroup().id)

resource logs 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: '${namePrefix}-logs'
  location: location
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: 30
  }
}

resource redis 'Microsoft.Cache/redis@2023-08-01' = {
  name: '${namePrefix}-redis-${suffix}'
  location: location
  properties: {
    sku: { name: 'Basic', family: 'C', capacity: 0 }
    enableNonSslPort: false
    minimumTlsVersion: '1.2'
  }
}

resource env 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: '${namePrefix}-env'
  location: location
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: logs.properties.customerId
        sharedKey: logs.listKeys().primarySharedKey
      }
    }
  }
}

var redisUrl = 'rediss://:${redis.listKeys().primaryKey}@${redis.properties.hostName}:6380/0'

resource web 'Microsoft.App/containerApps@2024-03-01' = {
  name: '${namePrefix}-web'
  location: location
  properties: {
    managedEnvironmentId: env.id
    configuration: {
      ingress: { external: true, targetPort: 3000, transport: 'http' }
      secrets: [
        { name: 'redis-url', value: redisUrl }
        { name: 'scheduler-secret', value: schedulerSecret }
      ]
    }
    template: {
      containers: [
        {
          name: 'web'
          image: webImage
          resources: { cpu: json('0.5'), memory: '1Gi' }
          env: [
            { name: 'SUPABASE_URL', value: supabaseUrl }
            { name: 'SUPABASE_PUBLISHABLE_KEY', value: supabasePublishableKey }
            { name: 'VITE_SUPABASE_URL', value: supabaseUrl }
            { name: 'VITE_SUPABASE_PUBLISHABLE_KEY', value: supabasePublishableKey }
            { name: 'REDIS_URL', secretRef: 'redis-url' }
            { name: 'SCHEDULER_SECRET', secretRef: 'scheduler-secret' }
          ]
          probes: [
            { type: 'Liveness', httpGet: { path: '/', port: 3000 }, periodSeconds: 30 }
            { type: 'Readiness', httpGet: { path: '/', port: 3000 }, periodSeconds: 10 }
          ]
        }
      ]
      scale: { minReplicas: 0, maxReplicas: 3 }
    }
  }
}

resource worker 'Microsoft.App/containerApps@2024-03-01' = {
  name: '${namePrefix}-worker'
  location: location
  properties: {
    managedEnvironmentId: env.id
    configuration: {
      ingress: { external: false, targetPort: 9090, transport: 'http' }
      secrets: [
        { name: 'redis-url', value: redisUrl }
        { name: 'scheduler-secret', value: schedulerSecret }
      ]
    }
    template: {
      containers: [
        {
          name: 'worker'
          image: workerImage
          resources: { cpu: json('0.25'), memory: '0.5Gi' }
          env: [
            { name: 'APP_URL', value: 'https://${web.properties.configuration.ingress.fqdn}' }
            { name: 'SCHEDULER_SECRET', secretRef: 'scheduler-secret' }
            { name: 'REDIS_URL', secretRef: 'redis-url' }
            { name: 'SCHEDULER_INTERVAL', value: '60s' }
            { name: 'WORKER_PORT', value: '9090' }
          ]
          probes: [
            { type: 'Liveness', httpGet: { path: '/healthz', port: 9090 }, periodSeconds: 30 }
          ]
        }
      ]
      scale: { minReplicas: 1, maxReplicas: 1 }
    }
  }
}

output webUrl string = 'https://${web.properties.configuration.ingress.fqdn}'
output redisHost string = redis.properties.hostName
output workerImage string = workerImage
