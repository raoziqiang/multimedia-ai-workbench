using './main.bicep'

// Replace these values before deployment. The password is passed separately and must not be added here.
param serverName = 'medialens-pg-unique-name'
param location = 'eastasia'
param administratorLogin = 'medialensadmin'
param allowedClientIp = '203.0.113.10' // Replace with the Open WebUI host public IPv4 address.
param databaseName = 'openwebui'
param skuName = 'Standard_B1ms'
