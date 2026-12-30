# Fixture: Flevoland home-battery subsidy

`RechtEnHoogteSubsidieThuisbatterij.dmn` is resource `aad56061-f499-11f1-938d-9ede454954c0` of
deployment `aad5605c-f499-11f1-938d-9ede454954c0` ("dynamischeSubsidie") on the Open Regels
Operaton (`https://operaton.open-regels.nl/engine-rest`), decision version 26, retrieved on
13 December 2026. CPRMV serves the same file at
`/raw/DMN1.3_aad5605c-f499-11f1-938d-9ede454954c0Raad56061-f499-11f1-938d-9ede454954c0_…`.

SHA-256: `96ec1590f96454f154ff8a5462709aca0c52a988ef357d27d0cf702de1dea516`.

`test/battery.test.ts` runs it with the binding of `thuisbatterij` in the service model
repository, as last recorded (`src/infra/content/repository.seed.json`). When the model changes on
Operaton, copy it again and update the version and hash above.
