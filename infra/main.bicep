@description('Globally unique Azure PostgreSQL Flexible Server name: lowercase letters, numbers, and hyphens only.')
param serverName string

@description('Azure region for the database.')
param location string = resourceGroup().location

@description('PostgreSQL administrator login. Do not use reserved Azure names such as admin or root.')
param administratorLogin string = 'medialensadmin'

@secure()
@description('Administrator password. Pass this only at deployment time; never commit it.')
param administratorLoginPassword string

@description('One public IPv4 address allowed to connect. Use a private endpoint for production workloads.')
param allowedClientIp string

@description('Database used by Open WebUI.')
param databaseName string = 'openwebui'

@allowed([
  'Standard_B1ms'
  'Standard_B2s'
  'Standard_D2s_v3'
])
@description('Azure PostgreSQL compute SKU.')
param skuName string = 'Standard_B1ms'

var firewallRuleName = 'allow-app-client'

resource postgresServer 'Microsoft.DBforPostgreSQL/flexibleServers@2024-08-01' = {
  name: serverName
  location: location
  sku: {
    name: skuName
    tier: skuName == 'Standard_B1ms' || skuName == 'Standard_B2s' ? 'Burstable' : 'GeneralPurpose'
  }
  properties: {
    version: '16'
    administratorLogin: administratorLogin
    administratorLoginPassword: administratorLoginPassword
    storage: {
      storageSizeGB: 32
      autoGrow: 'Enabled'
      tier: 'P4'
    }
    backup: {
      backupRetentionDays: 7
      geoRedundantBackup: 'Disabled'
    }
    highAvailability: {
      mode: 'Disabled'
    }
    network: {
      publicNetworkAccess: 'Enabled'
    }
    authConfig: {
      activeDirectoryAuth: 'Disabled'
      passwordAuth: 'Enabled'
    }
  }
}

resource appFirewallRule 'Microsoft.DBforPostgreSQL/flexibleServers/firewallRules@2024-08-01' = {
  parent: postgresServer
  name: firewallRuleName
  properties: {
    startIpAddress: allowedClientIp
    endIpAddress: allowedClientIp
  }
}

resource openWebUiDatabase 'Microsoft.DBforPostgreSQL/flexibleServers/databases@2024-08-01' = {
  parent: postgresServer
  name: databaseName
  properties: {
    charset: 'UTF8'
    collation: 'en_US.utf8'
  }
}

output databaseHost string = '${postgresServer.name}.postgres.database.azure.com'
output databaseNameOutput string = openWebUiDatabase.name
output administratorLoginOutput string = administratorLogin
output databaseUrlTemplate string = 'postgresql://${administratorLogin}:<URL_ENCODED_PASSWORD>@${postgresServer.name}.postgres.database.azure.com:5432/${databaseName}?sslmode=require'
