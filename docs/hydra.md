Go to hydra directory and run
```
/hydra create oauth2-client \
  --endpoint http://127.0.0.1:4445 \
  --id aurion_capitol \
  --name "AurionMail Admin Console" \
  --secret "replace-with-your-oidc-client-secret" \
  --access-token-strategy jwt \
  --audience "stalwart" \
  --grant-type authorization_code,refresh_token \
  --response-type code \
  --scope openid,profile,email,offline_access \
  --redirect-uri "https://admin.example.org/api/auth/callback" \
  --token-endpoint-auth-method client_secret_post \
  --skip-consent
```