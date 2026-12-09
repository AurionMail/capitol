# Stalwart JMAP API key example

Example `x:ApiKey/set` request body:

```json
{
  "using": [
    "urn:ietf:params:jmap:core",
    "urn:stalwart:jmap"
  ],
  "methodCalls": [
    [
      "x:ApiKey/set",
      {
        "accountId": "b",
        "create": {
          "new-key": {
            "description": "User API key",
            "permissions": {
              "@type": "Inherit"
            }
          }
        }
      },
      "0"
    ]
  ]
}
```

Send a JMAP request using the API token:

```sh
curl -i -s -X POST "https://mail.example.org/jmap/" \
  -H "Authorization: Bearer replace-with-your-stalwart-api-token" \
  -H "Content-Type: application/json" \
  -d '{
    "using": ["urn:ietf:params:jmap:core"],
    "methodCalls": [
      ["Core/echo", {"hello": "world"}, "0"]
    ]
  }'
```