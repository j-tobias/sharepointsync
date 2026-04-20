
The idea is to create an application which Syncs Data (firstly PDFs) from Sharepoint Pages to a Knowledgebase in OpenWebUI. To do so we will create a python based backend managed via uv, which handles all Operations a Trackkeeping. Additionally we will create a minimal Frontend for handling Configurations e.g. like Setting the Credentials for OpenWebUI and Sharepoint

Generally Important Concepts:
Sync Relation: Describes the relation between a specifc SharepointPage and Knowledgebase. 
- If a File is newly uploaded to Sharepoint it should be synced to the Knowledgebase
- If a File is changed in Sharepoint it should be synced to the Knowledgebase
- If a File in Sharepoint is deleted it should be excluded from all syncs (revertable in the UI)

Developer Hint: To make Sharepoint Interactions Simpler, we will use an n8n Endpoint for interacting with Sharepoint and retrieving Documents from specific Pages

Backend:
The backend will run a fastapi Server which will make API calls to Sharepoint and to OpenWebUI. It will also run a database where the relations between SharepointPage and Knowledgebases are stored together with additional Information like, last update, excluded from sync, Sharepoint-Hash, Knowledgebase-Hash, ...
We can have a tmp directory for temporarly storing Files while uploading them to OWUI, however due to security reasons the tmp directory should be cleaned of those files after the sync.

The backend will expose an API where the Frontend can run on top of

Frontend:
The frontend will provide a minimalistic overview, where Users can manage Credentials, Sync Relations. To keep the Overview Clean, i would suggest to create a Detail Page for every Sync Relation where the Sharepoint Page is shown and the OWUI Knowledgebase is shown. Then for this SyncRelation all Files are shown and a manual sync can be triggered
All Sync Relations can be shown in an Overview Page where also a new SyncRelation can be created. The creation of a SyncRelation should be assisted with a probe call if the SharepointPage is reachable and if the Knowledgebase is accessible / exists / write-permission
Finally the Frontend has a Config/Settings Page where Credentials Like OpenWebUI BaseUrl and APIKEY can be set as well as the Sharepoint Right Delegation/Authentication can be made

The Frontend should be secured by a Username and Password



## n8n Webhook Interface

The n8n webhook exposes a single POST endpoint with Basic Auth.
Needed Configuration:
- BaseUrl, Username, Password

The POST endpoint has 2 functionalities behind it
1. Discovery Documents in a Sharepoint Page
2. Get Single Document returned as Binary Data

#### 1. Discover Documents in a Sharepoint Page

Params:
- "SiteID": "string" Sharepoint SiteID will be provided by User during setup of SyncRelation
- "Command": "get-items" this is for the endpoint to differentiate between functioality 1 and 2

This will return something like:

i have redacted sensible information with #########
[
    {
        "@odata.etag": "\"a2bf9d0c-0e27-4217-960a-bdece26ee301,1\"",
        "createdBy": {
            "user": {
                "email": "#########",
                "id": "5c187ed1-aa9e-40a0-b0a8-93d3c388960f",
                "displayName": "#########"
            }
        },
        "createdDateTime": "2025-11-12T01:20:51Z",
        "eTag": "\"a2bf9d0c-0e27-4217-960a-bdece26ee301,1\"",
        "id": "196",
        "lastModifiedBy": {
            "application": {
                "id": "00000005-0000-0ff1-ce00-000000000000",
                "displayName": "00000005-0000-0ff1-ce00-000000000000"
            },
            "user": {
                "email": "#########",
                "id": "5c187ed1-aa9e-40a0-b0a8-93d3c388960f",
                "displayName": "#########"
            }
        },
        "lastModifiedDateTime": "2025-11-12T01:20:51Z",
        "parentReference": {
            "id": "b591f273-6b47-4241-a404-27a35af2cf94",
            "listId": "56013f3e-1186-49e0-a777-d6cbd2e824da",
            "siteId": "#########.sharepoint.com,96933c4e-d671-4c9e-aa8b-5a9f271668ea,9046703d-265f-4f2c-88f0-4b5fed188ec2"
        },
        "webUrl": "https://#########.sharepoint.com/sites/allcompany/Freigegebene%20Dokumente/Apps/Viva%20Engage/Danfoss_Innomotics_ME_Nov2025_FINAL.pdf",
        "contentType": {
            "id": "0x0101003496FB126EB1144FB996363C7362E186",
            "name": "Dokument"
        }
    },
    {
        "@odata.etag": "\"94bed9c7-d19c-460e-9184-ae0129de1c17,1\"",
        "createdBy": {
            "user": {
                "email": "#########",
                "id": "051e44b2-aeab-4fb1-b813-4a29bb256985",
                "displayName": "#########"
            }
        },
        "createdDateTime": "2025-12-11T12:32:55Z",
        "eTag": "\"94bed9c7-d19c-460e-9184-ae0129de1c17,1\"",
        "id": "283",
        "lastModifiedBy": {
            "application": {
                "id": "00000005-0000-0ff1-ce00-000000000000",
                "displayName": "00000005-0000-0ff1-ce00-000000000000"
            },
            "user": {
                "email": "#########",
                "id": "051e44b2-aeab-4fb1-b813-4a29bb256985",
                "displayName": "#########"
            }
        },
        "lastModifiedDateTime": "2025-12-11T12:32:55Z",
        "parentReference": {
            "id": "b591f273-6b47-4241-a404-27a35af2cf94",
            "listId": "56013f3e-1186-49e0-a777-d6cbd2e824da",
            "siteId": "#########.sharepoint.com,96933c4e-d671-4c9e-aa8b-5a9f271668ea,9046703d-265f-4f2c-88f0-4b5fed188ec2"
        },
        "webUrl": "https://#########.sharepoint.com/sites/allcompany/Freigegebene%20Dokumente/Apps/Viva%20Engage/Project%20Management%20Fundamentals.pdf",
        "contentType": {
            "id": "0x0101003496FB126EB1144FB996363C7362E186",
            "name": "Dokument"
        }
    },
    {
        "@odata.etag": "\"3c412e8a-b405-43e5-9cac-2608ee562a9c,1\"",
        "createdBy": {
            "user": {
                "email": "#########",
                "id": "051e44b2-aeab-4fb1-b813-4a29bb256985",
                "displayName": "#########"
            }
        },
        "createdDateTime": "2025-12-18T12:24:37Z",
        "eTag": "\"3c412e8a-b405-43e5-9cac-2608ee562a9c,1\"",
        "id": "303",
        "lastModifiedBy": {
            "application": {
                "id": "00000005-0000-0ff1-ce00-000000000000",
                "displayName": "00000005-0000-0ff1-ce00-000000000000"
            },
            "user": {
                "email": "#########",
                "id": "051e44b2-aeab-4fb1-b813-4a29bb256985",
                "displayName": "#########"
            }
        },
        "lastModifiedDateTime": "2025-12-18T12:24:37Z",
        "parentReference": {
            "id": "b591f273-6b47-4241-a404-27a35af2cf94",
            "listId": "56013f3e-1186-49e0-a777-d6cbd2e824da",
            "siteId": "#########.sharepoint.com,96933c4e-d671-4c9e-aa8b-5a9f271668ea,9046703d-265f-4f2c-88f0-4b5fed188ec2"
        },
        "webUrl": "https://#########.sharepoint.com/sites/allcompany/Freigegebene%20Dokumente/Apps/Viva%20Engage/Leadership%20Presence%20and%20Impact.pdf",
        "contentType": {
            "id": "0x0101003496FB126EB1144FB996363C7362E186",
            "name": "Dokument"
        }
    },
    {
        "@odata.etag": "\"57493d90-0155-41f4-abdd-d25a534d0330,1\"",
        "createdBy": {
            "user": {
                "email": "#########",
                "id": "051e44b2-aeab-4fb1-b813-4a29bb256985",
                "displayName": "#########"
            }
        },
        "createdDateTime": "2026-01-13T14:50:18Z",
        "eTag": "\"57493d90-0155-41f4-abdd-d25a534d0330,1\"",
        "id": "330",
        "lastModifiedBy": {
            "application": {
                "id": "00000005-0000-0ff1-ce00-000000000000",
                "displayName": "00000005-0000-0ff1-ce00-000000000000"
            },
            "user": {
                "email": "#########",
                "id": "051e44b2-aeab-4fb1-b813-4a29bb256985",
                "displayName": "#########"
            }
        },
        "lastModifiedDateTime": "2026-01-13T14:50:18Z",
        "parentReference": {
            "id": "b591f273-6b47-4241-a404-27a35af2cf94",
            "listId": "56013f3e-1186-49e0-a777-d6cbd2e824da",
            "siteId": "#########.sharepoint.com,96933c4e-d671-4c9e-aa8b-5a9f271668ea,9046703d-265f-4f2c-88f0-4b5fed188ec2"
        },
        "webUrl": "https://#########.sharepoint.com/sites/allcompany/Freigegebene%20Dokumente/Apps/Viva%20Engage/Leadership%20Presence%20and%20Impact%201.pdf",
        "contentType": {
            "id": "0x0101003496FB126EB1144FB996363C7362E186",
            "name": "Dokument"
        }
    },
    {
        "@odata.etag": "\"12024e69-7bb9-4102-aeb5-d350ef17eb80,1\"",
        "createdBy": {
            "user": {
                "email": "#########",
                "id": "908aadb1-bdf0-43fd-be5c-acdb2826bff8",
                "displayName": "#########"
            }
        },
        "createdDateTime": "2026-01-14T08:17:19Z",
        "eTag": "\"12024e69-7bb9-4102-aeb5-d350ef17eb80,1\"",
        "id": "333",
        "lastModifiedBy": {
            "application": {
                "id": "00000005-0000-0ff1-ce00-000000000000",
                "displayName": "00000005-0000-0ff1-ce00-000000000000"
            },
            "user": {
                "email": "#########",
                "id": "908aadb1-bdf0-43fd-be5c-acdb2826bff8",
                "displayName": "#########"
            }
        },
        "lastModifiedDateTime": "2026-01-14T08:17:19Z",
        "parentReference": {
            "id": "b591f273-6b47-4241-a404-27a35af2cf94",
            "listId": "56013f3e-1186-49e0-a777-d6cbd2e824da",
            "siteId": "innomotics.sharepoint.com,96933c4e-d671-4c9e-aa8b-5a9f271668ea,9046703d-265f-4f2c-88f0-4b5fed188ec2"
        },
        "webUrl": "https://#########.sharepoint.com/sites/allcompany/Freigegebene%20Dokumente/Apps/Viva%20Engage/FutureCem_Innomotics_010925_sent.pdf",
        "contentType": {
            "id": "0x0101003496FB126EB1144FB996363C7362E186",
            "name": "Dokument"
        }
    }
]


#### 2. Get Single Document returned as Binary Data

Params:
- "Command": "get-file" similar as above this is used to differentiate between the functionalities
- "SiteID": "String" will be provided by User during setup of SyncRelation
- "FileID": "String" FileID are returned by previous call in this example they are: "196", "283", "303", "330", "333"


