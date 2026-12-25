// Harness on Azure Container Apps: web app + scheduler worker + Azure Cache
// for Redis + Key Vault + managed identity + Log Analytics.
// Supabase stays the database and auth provider.

targetScope = 'resourceGroup'

@description('Short name prefix for all resources.')
@minLength(3)
@maxLength(10)
param namePrefix string = 'harness'

param location string = resourceGroup().location

@description('Web app container image. Defaults to the public GHCR image.')
param webImage string = 'ghcr.io/natwarupadhyay/agent-harness:latest'

@description('Scheduler worker container image. Defaults to the public GHCR image.')
param workerImage string = 'ghcr.io/natwarupadhyay/agent-harness-worker:latest'

@description('Container registry login server, for example myregistry.azurecr.io. Leave empty to pull public images without credentials.')
param registryServer string = ''

@description('Registry username. Used only when registryServer is set.')
param registryUsername string = ''

@description('Registry password. Used only when registryServer is set.')
@secure()
param registryPassword string = ''

@description('Supabase project URL.')
param supabaseUrl string

@description('Supabase publishable (anon) key. Safe to expose to the browser.')
param supabasePublishableKey string

@description('Shared secret between the worker and the app. Stored in Key Vault.')
@secure()
param schedulerSecret string

@description('Minimum number of web replicas. Keep at least 1 so scheduled ticks do not hit a cold start.')
@minValue(0)
@maxValue(10)
param webMinReplicas int = 1

@description('Azure Cache for Redis SKU. Use Standard for an SLA and private endpoint support.')
@allowed(['Basic', 'Standard'])
param redisSku string = 'Basic'

var suffix = uniqueString(resourceGroup().id)
var redisUrl = 'rediss://:${redis.listKeys().primaryKey}@${redis.properties.hostName}:6380/0'
var kvSecretsUserRoleId = '4633458b-17de-408a-b874-0445c86b69e6'
var useRegistry = !empty(registryServer)
var appIdentity = {
  type: 'UserAssigned'
  userAssignedIdentities: {
    '${identity.id}': {}
  }
}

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
    sku: {
      name: redisSku
      family: 'C'
      capacity: redisSku == 'Standard' ? 1 : 0
    }
    enableNonSslPort: false
    minimumTlsVersion: '1.2'
  }
}

resource vault 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: '${namePrefix}kv${take(suffix, 8)}'
  location: location
  properties: {
    tenantId: tenant().tenantId
    sku: { family: 'A', name: 'standard' }
    enableRbacAuthorization: true
    enableSoftDelete: true
    softDeleteRetentionInDays: 7
  }
}

resource redisUrlSecret 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: vault
  name: 'redis-url'
  properties: {
    value: redisUrl
  }
}

resource schedulerSecretEntry 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: vault
  name: 'scheduler-secret'
  properties: {
    value: schedulerSecret
  }
}

resource identity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: '${namePrefix}-id'
  location: location
}

resource kvSecretsUser 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(vault.id, identity.id, kvSecretsUserRoleId)
  scope: vault
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', kvSecretsUserRoleId)
    principalId: identity.properties.principalId
    principalType: 'ServicePrincipal'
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

var appSecrets = [
  {
    name: 'redis-url'
    keyVaultUrl: '${vault.properties.vaultUri}secrets/redis-url'
    identity: identity.id
  }
  {
    name: 'scheduler-secret'
    keyVaultUrl: '${vault.properties.vaultUri}secrets/scheduler-secret'
    identity: identity.id
  }
  {
    name: 'registry-password'
    value: useRegistry ? registryPassword : ''
  }
]

resource web 'Microsoft.App/containerApps@2024-03-01' = {
  name: '${namePrefix}-web'
  location: location
  identity: appIdentity
  properties: {
    managedEnvironmentId: env.id
    configuration: {
      ingress: { external: true, targetPort: 3000, transport: 'http' }
      secrets: appSecrets
      registries: useRegistry
        ? [
            {
              server: registryServer
              username: registryUsername
              passwordSecretRef: 'registry-password'
            }
          ]
        : []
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
      scale: { minReplicas: webMinReplicas, maxReplicas: 3 }
    }
  }
  dependsOn: [kvSecretsUser]
}

resource worker 'Microsoft.App/containerApps@2024-03-01' = {
  name: '${namePrefix}-worker'
  location: location
  identity: appIdentity
  properties: {
    managedEnvironmentId: env.id
    configuration: {
      ingress: { external: false, targetPort: 9090, transport: 'http' }
      secrets: appSecrets
      registries: useRegistry
        ? [
            {
              server: registryServer
              username: registryUsername
              passwordSecretRef: 'registry-password'
            }
          ]
        : []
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
            { type: 'Readiness', httpGet: { path: '/healthz', port: 9090 }, periodSeconds: 10 }
          ]
        }
      ]
      scale: { minReplicas: 1, maxReplicas: 1 }
    }
  }
  dependsOn: [kvSecretsUser]
}

output webUrl string = 'https://${web.properties.configuration.ingress.fqdn}'
output redisHost string = redis.properties.hostName
output keyVaultName string = vault.name
output keyVaultUri string = vault.properties.vaultUri
output workerImage string = workerImage
