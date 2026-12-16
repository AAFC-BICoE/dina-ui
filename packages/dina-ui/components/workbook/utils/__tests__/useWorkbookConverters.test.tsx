import * as ApiClientContext from "common-ui/lib/api-client/ApiClientContext";
import { render } from "@testing-library/react";
import {
  FieldMappingConfigType,
  LinkOrCreateSetting,
  WorkbookColumnMap,
  WorkbookDataTypeEnum
} from "../..";
import { useWorkbookConverter } from "../useWorkbookConverter";
import { DinaIntlProvider } from "../../../../intl/dina-ui-intl";
import { COLLECTION_OTHER_IDENTIFIERS_ID } from "@dina-ui/components/controlled-vocabulary/controlledVocabularyItemUtils";

const mockConfig: FieldMappingConfigType = {
  mockEntity: {
    relationshipConfig: {
      type: "mock-entity",
      hasGroup: true,
      baseApiPath: "fake-api",
      allowAppendData: true,
      fieldColumnLocaleId: "test"
    },
    stringField: { dataType: WorkbookDataTypeEnum.STRING },
    numberField: { dataType: WorkbookDataTypeEnum.NUMBER },
    booleanField: { dataType: WorkbookDataTypeEnum.BOOLEAN },
    stringArrayField: { dataType: WorkbookDataTypeEnum.STRING_ARRAY },
    numberArrayField: { dataType: WorkbookDataTypeEnum.NUMBER_ARRAY },
    mapField: {
      dataType: WorkbookDataTypeEnum.MANAGED_ATTRIBUTES,
      endpoint: "managed attribute endpoint",
      managedAttributeComponent: "component"
    },
    vocabularyField: {
      dataType: WorkbookDataTypeEnum.VOCABULARY,
      endpoint: "vocabulary endpoint"
    },
    controlledVocabularyField: {
      dataType: WorkbookDataTypeEnum.CONTROLLED_VOCABULARY,
      filter: {
        "controlledVocabulary.uuid": COLLECTION_OTHER_IDENTIFIERS_ID,
        dinaComponent: "MATERIAL_SAMPLE"
      }
    },
    enumField: {
      dataType: WorkbookDataTypeEnum.ENUM,
      allowedValues: [
        { label: "Option 1", value: "option1" },
        { label: "Option 2", value: "option2" }
      ]
    },
    objectField: {
      dataType: WorkbookDataTypeEnum.OBJECT,
      relationshipConfig: {
        linkOrCreateSetting: LinkOrCreateSetting.LINK_OR_CREATE,
        type: "object-field",
        baseApiPath: "fake-api",
        hasGroup: true
      },
      attributes: {
        name: { dataType: WorkbookDataTypeEnum.STRING },
        age: { dataType: WorkbookDataTypeEnum.NUMBER },
        address: {
          dataType: WorkbookDataTypeEnum.OBJECT,
          relationshipConfig: {
            linkOrCreateSetting: LinkOrCreateSetting.CREATE,
            type: "address",
            baseApiPath: "fake-api",
            hasGroup: true
          },
          attributes: {
            addressLine1: { dataType: WorkbookDataTypeEnum.STRING },
            city: { dataType: WorkbookDataTypeEnum.STRING },
            province: { dataType: WorkbookDataTypeEnum.STRING },
            postalCode: { dataType: WorkbookDataTypeEnum.STRING }
          }
        },
        contact: {
          dataType: WorkbookDataTypeEnum.OBJECT,
          attributes: {
            name: { dataType: WorkbookDataTypeEnum.STRING },
            telephone: { dataType: WorkbookDataTypeEnum.STRING },
            email: { dataType: WorkbookDataTypeEnum.STRING }
          }
        }
      }
    },
    objectArrayField: {
      dataType: WorkbookDataTypeEnum.OBJECT_ARRAY,
      relationshipConfig: {
        linkOrCreateSetting: LinkOrCreateSetting.LINK_OR_CREATE,
        type: "object-array",
        baseApiPath: "fake-api",
        hasGroup: true
      },
      attributes: {
        name: { dataType: WorkbookDataTypeEnum.STRING },
        age: { dataType: WorkbookDataTypeEnum.NUMBER },
        collector: {
          dataType: WorkbookDataTypeEnum.OBJECT,
          attributes: {
            name: { dataType: WorkbookDataTypeEnum.STRING },
            age: { dataType: WorkbookDataTypeEnum.NUMBER }
          }
        }
      }
    }
  }
};

const mockWorkbookData = [
  {
    stringField: "string value1",
    numberField: "123",
    booleanField: "true",
    "objectField.name": "object name 1",
    "objectField.age": "12",
    "objectField.address.addressLine1": "object 1 address line 1",
    "objectField.address.city": "object 1 address city",
    "objectField.contact.name": "John",
    "objectField.contact.telephone": "11111111",
    "objectField.contact.email": "sss@sss.com",
    "objectArrayField.name": "name1",
    "objectArrayField.age": "11",
    "objectArrayField.collector.name": "Tom",
    "objectArrayField.collector.age": "61"
  }
];

function getWorkbookConverter(
  mappingConfig: FieldMappingConfigType,
  entityName: string
) {
  const returnVal: ReturnType<typeof useWorkbookConverter> = {} as any;
  function TestComponent() {
    Object.assign(returnVal, useWorkbookConverter(mappingConfig, entityName));
    return <></>;
  }
  render(
    <DinaIntlProvider>
      <TestComponent />
    </DinaIntlProvider>
  );
  return returnVal;
}

describe("useWorkbookConverters", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    jest.restoreAllMocks();
  });

  it("getPathOfField should find filedName", () => {
    jest.spyOn(ApiClientContext, "useApiClient").mockReturnValue({
      apiClient: {
        get: jest.fn().mockResolvedValue({})
      } as any,
      save: jest.fn()
    } as any);
    const { getPathOfField } = getWorkbookConverter(mockConfig, "mockEntity");
    expect(getPathOfField("stringField")).toEqual("stringField");
    expect(getPathOfField("objectField")).toEqual("objectField");
    expect(getPathOfField("objectArrayField")).toEqual("objectArrayField");
    expect(getPathOfField("objectField.address.city")).toEqual(
      "objectField.address.city"
    );
    expect(getPathOfField("city")).toEqual("objectField.address.city");
  });

  it("findFieldDataType should not find filedName", () => {
    jest.spyOn(ApiClientContext, "useApiClient").mockReturnValue({
      apiClient: {
        get: jest.fn().mockResolvedValue({})
      } as any,
      save: jest.fn()
    } as any);
    const { getPathOfField } = getWorkbookConverter(mockConfig, "mockEntity");
    expect(getPathOfField("stringFields")).toBeUndefined();
  });

  it("findFieldDataType should return the first field path if fieldName is not unique", () => {
    jest.spyOn(ApiClientContext, "useApiClient").mockReturnValue({
      apiClient: {
        get: jest.fn().mockResolvedValue({})
      } as any,
      save: jest.fn()
    } as any);
    const { getPathOfField: getPathOfField2 } = getWorkbookConverter(
      {
        mockEntity: {
          relationshipConfig: {
            type: "mock-entity",
            hasGroup: true,
            baseApiPath: "fake-api",
            allowAppendData: true,
            fieldColumnLocaleId: "test"
          },
          dog: {
            dataType: WorkbookDataTypeEnum.OBJECT,
            attributes: {
              name: {
                dataType: WorkbookDataTypeEnum.STRING
              }
            }
          },
          cat: {
            dataType: WorkbookDataTypeEnum.OBJECT,
            attributes: {
              name: {
                dataType: WorkbookDataTypeEnum.STRING
              }
            }
          }
        }
      },
      "mockEntity"
    );
    expect(getPathOfField2("name")).toEqual("dog.name");
  });

  it("flattenedConfig", () => {
    jest.spyOn(ApiClientContext, "useApiClient").mockReturnValue({
      apiClient: {
        get: jest.fn().mockResolvedValue({})
      } as any,
      save: jest.fn()
    } as any);
    const { flattenedConfig } = getWorkbookConverter(mockConfig, "mockEntity");
    expect(flattenedConfig).toEqual({
      relationshipConfig: {
        baseApiPath: "fake-api",
        hasGroup: true,
        type: "mock-entity",
        allowAppendData: true,
        fieldColumnLocaleId: "test"
      },
      booleanField: {
        dataType: "boolean"
      },
      enumField: {
        allowedValues: [
          { label: "Option 1", value: "option1" },
          { label: "Option 2", value: "option2" }
        ],
        dataType: "enum"
      },
      mapField: {
        dataType: "managedAttributes",
        endpoint: "managed attribute endpoint",
        managedAttributeComponent: "component"
      },
      numberArrayField: {
        dataType: "number[]"
      },
      numberField: {
        dataType: "number"
      },
      objectArrayField: {
        dataType: "object[]",
        relationshipConfig: {
          linkOrCreateSetting: LinkOrCreateSetting.LINK_OR_CREATE,
          type: "object-array",
          baseApiPath: "fake-api",
          hasGroup: true
        },
        attributes: {
          age: {
            dataType: "number"
          },
          collector: {
            attributes: {
              age: {
                dataType: "number"
              },
              name: {
                dataType: "string"
              }
            },
            dataType: "object"
          },
          name: {
            dataType: "string"
          }
        }
      },
      "objectArrayField.age": {
        dataType: "number"
      },
      "objectArrayField.collector": {
        attributes: {
          age: {
            dataType: "number"
          },
          name: {
            dataType: "string"
          }
        },
        dataType: "object"
      },
      "objectArrayField.collector.age": {
        dataType: "number"
      },
      "objectArrayField.collector.name": {
        dataType: "string"
      },
      "objectArrayField.name": {
        dataType: "string"
      },
      objectField: {
        attributes: {
          address: {
            dataType: "object",
            relationshipConfig: {
              linkOrCreateSetting: LinkOrCreateSetting.CREATE,
              type: "address",
              baseApiPath: "fake-api",
              hasGroup: true
            },
            attributes: {
              addressLine1: {
                dataType: "string"
              },
              city: {
                dataType: "string"
              },
              postalCode: {
                dataType: "string"
              },
              province: {
                dataType: "string"
              }
            }
          },
          age: {
            dataType: "number"
          },
          name: {
            dataType: "string"
          },
          contact: {
            attributes: {
              email: {
                dataType: "string"
              },
              name: {
                dataType: "string"
              },
              telephone: {
                dataType: "string"
              }
            },
            dataType: "object"
          }
        },
        dataType: "object",
        relationshipConfig: {
          baseApiPath: "fake-api",
          hasGroup: true,
          linkOrCreateSetting: LinkOrCreateSetting.LINK_OR_CREATE,
          type: "object-field"
        }
      },
      "objectField.address": {
        attributes: {
          addressLine1: {
            dataType: "string"
          },
          city: {
            dataType: "string"
          },
          postalCode: {
            dataType: "string"
          },
          province: {
            dataType: "string"
          }
        },
        dataType: "object",
        relationshipConfig: {
          linkOrCreateSetting: LinkOrCreateSetting.CREATE,
          type: "address",
          baseApiPath: "fake-api",
          hasGroup: true
        }
      },
      "objectField.address.addressLine1": {
        dataType: "string"
      },
      "objectField.address.city": {
        dataType: "string"
      },
      "objectField.address.postalCode": {
        dataType: "string"
      },
      "objectField.address.province": {
        dataType: "string"
      },
      "objectField.age": {
        dataType: "number"
      },
      "objectField.name": {
        dataType: "string"
      },
      "objectField.contact": {
        attributes: {
          email: {
            dataType: "string"
          },
          name: {
            dataType: "string"
          },
          telephone: {
            dataType: "string"
          }
        },
        dataType: "object"
      },
      "objectField.contact.email": {
        dataType: "string"
      },
      "objectField.contact.name": {
        dataType: "string"
      },
      "objectField.contact.telephone": {
        dataType: "string"
      },
      stringArrayField: {
        dataType: "string[]"
      },
      stringField: {
        dataType: "string"
      },
      controlledVocabularyField: {
        dataType: "controlledVocabulary",
        filter: {
          "controlledVocabulary.uuid": COLLECTION_OTHER_IDENTIFIERS_ID,
          dinaComponent: "MATERIAL_SAMPLE"
        }
      },
      vocabularyField: {
        dataType: "vocabulary",
        endpoint: "vocabulary endpoint"
      }
    });
  });

  it("getFieldRelationshipConfig", () => {
    jest.spyOn(ApiClientContext, "useApiClient").mockReturnValue({
      apiClient: {
        get: jest.fn().mockResolvedValue({})
      } as any,
      save: jest.fn()
    } as any);
    const { getFieldRelationshipConfig } = getWorkbookConverter(
      mockConfig,
      "mockEntity"
    );
    expect(getFieldRelationshipConfig()).toEqual({
      type: "mock-entity",
      hasGroup: true,
      baseApiPath: "fake-api",
      allowAppendData: true,
      fieldColumnLocaleId: "test"
    });
    expect(getFieldRelationshipConfig("objectField")).toEqual({
      type: "object-field",
      hasGroup: true,
      linkOrCreateSetting: LinkOrCreateSetting.LINK_OR_CREATE,
      baseApiPath: "fake-api"
    });
    expect(getFieldRelationshipConfig("unknownField")).toEqual(undefined);
  });

  it("linkRelationshipAttribute 1", async () => {
    const mockSave = jest.fn().mockResolvedValue([
      { id: "newId1", type: "object-field", name: "name1" },
      { id: "newId2", type: "object-field", name: "name1" }
    ]);
    jest.spyOn(ApiClientContext, "useApiClient").mockReturnValue({
      apiClient: {
        get: jest.fn().mockResolvedValue({})
      } as any,
      save: mockSave
    } as any);
    const { linkRelationshipAttribute, saveWithPendingCreates } =
      getWorkbookConverter(mockConfig, "mockEntity");
    const mockResource: any = {
      attr1: 123,
      attr2: "abc",
      attr3: [123, 345],
      attr4: { name: "ddd", age: 12 },
      relationshipConfig: {
        baseApiPath: "fake-api",
        hasGroup: true,
        linkOrCreateSetting: LinkOrCreateSetting.LINK_OR_CREATE,
        type: "mock-resource"
      },
      objectAttr1: {
        name: "name1",
        relationshipConfig: {
          baseApiPath: "fake-api",
          hasGroup: true,
          linkOrCreateSetting: LinkOrCreateSetting.LINK_OR_CREATE,
          type: "object-field"
        }
      },
      objectArray1: [
        {
          name: "name1",
          relationshipConfig: {
            baseApiPath: "fake-api",
            hasGroup: true,
            linkOrCreateSetting: LinkOrCreateSetting.LINK_OR_CREATE,
            type: "object-field"
          }
        }
      ]
    };
    const mockWorkbookColumnMap: WorkbookColumnMap = {
      attr1: {
        fieldPath: "attr1",
        showOnUI: true,
        mapRelationship: false,
        valueMapping: {},
        numOfUniqueValues: 100,
        originalColumnName: "",
        multipleValueMappings: {}
      },
      attr2: {
        fieldPath: "attr2",
        showOnUI: true,
        mapRelationship: false,
        valueMapping: {},
        numOfUniqueValues: 100,
        originalColumnName: "",
        multipleValueMappings: {}
      },
      attr3: {
        fieldPath: "attr3",
        showOnUI: true,
        mapRelationship: false,
        valueMapping: {},
        numOfUniqueValues: 100,
        originalColumnName: "",
        multipleValueMappings: {}
      },
      attr4: {
        fieldPath: "attr4",
        showOnUI: true,
        mapRelationship: false,
        valueMapping: {},
        numOfUniqueValues: 100,
        originalColumnName: "",
        multipleValueMappings: {}
      },
      "objectAttr1.name1": {
        fieldPath: "objectAttr1.name1",
        showOnUI: true,
        mapRelationship: true,
        valueMapping: {
          name1: { id: "id-name1", type: "object-field" }
        },
        numOfUniqueValues: 1,
        originalColumnName: "",
        multipleValueMappings: {}
      },
      "objectArray1.name1": {
        fieldPath: "objectAttr1.name1",
        showOnUI: true,
        mapRelationship: true,
        valueMapping: {
          name1: { id: "id-name1", type: "object-field" }
        },
        numOfUniqueValues: 1,
        originalColumnName: "",
        multipleValueMappings: {}
      }
    };

    for (const key of Object.keys(mockResource)) {
      await linkRelationshipAttribute(
        mockResource,
        mockWorkbookColumnMap,
        key,
        "group1"
      );
    }
    await saveWithPendingCreates(async () => undefined);
    expect(mockResource).toEqual({
      attr1: 123,
      attr2: "abc",
      attr3: [123, 345],
      attr4: {
        age: 12,
        name: "ddd"
      },
      group: "group1",
      relationships: {
        objectArray1: {
          data: [
            {
              id: "newId2",
              type: "object-field"
            }
          ]
        },
        objectAttr1: {
          data: {
            id: "newId1",
            type: "object-field"
          }
        }
      },
      type: "mock-resource"
    });
  });

  it("linkRelationshipAttribute 2", async () => {
    const mockSave = jest.fn().mockResolvedValue([
      { id: "newId1", type: "object-field", name: "name1" },
      { id: "newId2", type: "object-field", name: "name1" }
    ]);
    jest.spyOn(ApiClientContext, "useApiClient").mockReturnValue({
      apiClient: {
        get: jest.fn().mockResolvedValue({})
      } as any,
      save: mockSave
    } as any);
    const { linkRelationshipAttribute, saveWithPendingCreates } =
      getWorkbookConverter(mockConfig, "mockEntity");
    const mockResource: any = {
      attr1: 123,
      attr2: "abc",
      attr3: [123, 345],
      attr4: { name: "ddd", age: 12 },
      relationshipConfig: {
        baseApiPath: "fake-api",
        hasGroup: true,
        linkOrCreateSetting: LinkOrCreateSetting.LINK_OR_CREATE,
        type: "mock-resource"
      },
      objectAttr1: {
        name: "name1",
        relationshipConfig: {
          baseApiPath: "fake-api",
          hasGroup: true,
          linkOrCreateSetting: LinkOrCreateSetting.LINK_OR_CREATE,
          type: "object-field"
        }
      },
      objectArray1: [
        {
          name: "name1",
          relationshipConfig: {
            baseApiPath: "fake-api",
            hasGroup: true,
            linkOrCreateSetting: LinkOrCreateSetting.LINK_OR_CREATE,
            type: "object-field"
          }
        }
      ]
    };

    const mockWorkbookColumnMap: WorkbookColumnMap = {
      attr1: {
        fieldPath: "attr1",
        showOnUI: true,
        mapRelationship: false,
        valueMapping: {},
        numOfUniqueValues: 100,
        originalColumnName: "",
        multipleValueMappings: {}
      },
      attr2: {
        fieldPath: "attr2",
        showOnUI: true,
        mapRelationship: false,
        valueMapping: {},
        numOfUniqueValues: 100,
        originalColumnName: "",
        multipleValueMappings: {}
      },
      attr3: {
        fieldPath: "attr3",
        showOnUI: true,
        mapRelationship: false,
        valueMapping: {},
        numOfUniqueValues: 100,
        originalColumnName: "",
        multipleValueMappings: {}
      },
      attr4: {
        fieldPath: "attr4",
        showOnUI: true,
        mapRelationship: false,
        valueMapping: {},
        numOfUniqueValues: 100,
        originalColumnName: "",
        multipleValueMappings: {}
      },
      "objectAttr1.name1": {
        fieldPath: "objectAttr1.name1",
        showOnUI: true,
        mapRelationship: true,
        valueMapping: {
          name1: { id: "id-name1", type: "object-field" }
        },
        numOfUniqueValues: 1,
        originalColumnName: "",
        multipleValueMappings: {}
      },
      "objectArray1.name1": {
        fieldPath: "objectAttr1.name1",
        showOnUI: true,
        mapRelationship: true,
        valueMapping: {
          name1: { id: "id-name1", type: "object-field" }
        },
        numOfUniqueValues: 1,
        originalColumnName: "",
        multipleValueMappings: {}
      }
    };

    for (const key of Object.keys(mockResource)) {
      await linkRelationshipAttribute(
        mockResource,
        mockWorkbookColumnMap,
        key,
        "group1"
      );
    }
    // Both new records have the same type, so they are created in one request.
    await saveWithPendingCreates(async () => undefined);
    expect(mockSave).toHaveBeenCalledTimes(1);
    expect(mockSave).toHaveBeenCalledWith(
      [
        expect.objectContaining({ type: "object-field" }),
        expect.objectContaining({ type: "object-field" })
      ],
      { apiBaseUrl: "fake-api" }
    );
    expect(mockResource).toEqual({
      attr1: 123,
      attr2: "abc",
      attr3: [123, 345],
      attr4: {
        age: 12,
        name: "ddd"
      },
      group: "group1",
      relationships: {
        objectAttr1: {
          data: {
            id: "newId1",
            type: "object-field"
          }
        },
        objectArray1: {
          data: [
            {
              id: "newId2",
              type: "object-field"
            }
          ]
        }
      },
      type: "mock-resource"
    });
  });

  it("saveWithPendingCreates sends one request per resource type", async () => {
    const mockSave = jest.fn(async (args: any[]) =>
      args.map((arg, i) => ({ id: `${arg.type}-${i}`, type: arg.type }))
    );
    jest.spyOn(ApiClientContext, "useApiClient").mockReturnValue({
      apiClient: { get: jest.fn().mockResolvedValue({}) } as any,
      save: mockSave
    } as any);
    const { linkRelationshipAttribute, saveWithPendingCreates } =
      getWorkbookConverter(mockConfig, "mockEntity");
    const createConfig = (type: string) => ({
      baseApiPath: "fake-api",
      hasGroup: true,
      linkOrCreateSetting: LinkOrCreateSetting.CREATE,
      type
    });
    const mockResource: any = {
      relationshipConfig: createConfig("mock-resource"),
      a: { name: "a", relationshipConfig: createConfig("type-a") },
      b: { name: "b", relationshipConfig: createConfig("type-b") },
      c: { name: "c", relationshipConfig: createConfig("type-a") }
    };

    for (const key of Object.keys(mockResource)) {
      await linkRelationshipAttribute(mockResource, {}, key, "group1");
    }
    await saveWithPendingCreates(async () => undefined);

    expect(mockSave).toHaveBeenCalledTimes(2);
    expect(mockResource.relationships).toEqual({
      a: { data: { id: "type-a-0", type: "type-a" } },
      b: { data: { id: "type-b-0", type: "type-b" } },
      c: { data: { id: "type-a-1", type: "type-a" } }
    });
    expect(
      mockSave.mock.calls.map(([args]) => args.map((a) => a.type))
    ).toEqual([["type-a", "type-a"], ["type-b"]]);
  });

  describe("saveWithPendingCreates cleanup", () => {
    const createConfig = (type: string) => ({
      baseApiPath: "fake-api",
      hasGroup: true,
      linkOrCreateSetting: LinkOrCreateSetting.CREATE,
      type
    });

    // Queues two "type-a" records and one "type-b" record.
    async function setup(mockSave: jest.Mock) {
      const mockBulkDelete = jest.fn().mockResolvedValue({});
      jest.spyOn(ApiClientContext, "useApiClient").mockReturnValue({
        apiClient: { get: jest.fn().mockResolvedValue({}) } as any,
        save: mockSave,
        bulkDeleteResources: mockBulkDelete
      } as any);
      const { linkRelationshipAttribute, saveWithPendingCreates } =
        getWorkbookConverter(mockConfig, "mockEntity");
      const mockResource: any = {
        relationshipConfig: createConfig("mock-resource"),
        a: { name: "a", relationshipConfig: createConfig("type-a") },
        b: { name: "b", relationshipConfig: createConfig("type-b") },
        c: { name: "c", relationshipConfig: createConfig("type-a") }
      };
      for (const key of Object.keys(mockResource)) {
        await linkRelationshipAttribute(mockResource, {}, key, "group1");
      }
      return { saveWithPendingCreates, mockBulkDelete };
    }

    const createdIds = async (args: any[]) =>
      args.map((arg, i) => ({ id: `${arg.type}-${i}`, type: arg.type }));

    it("keeps the created records and returns the result when saving succeeds", async () => {
      const { saveWithPendingCreates, mockBulkDelete } = await setup(
        jest.fn(createdIds)
      );

      await expect(
        saveWithPendingCreates(async () => "saved")
      ).resolves.toEqual("saved");
      expect(mockBulkDelete).not.toHaveBeenCalled();
    });

    it("deletes the created records when saving the resources that link to them fails", async () => {
      const { saveWithPendingCreates, mockBulkDelete } = await setup(
        jest.fn(createdIds)
      );

      await expect(
        saveWithPendingCreates(async () => {
          throw new Error("save failed");
        })
      ).rejects.toThrow("save failed");

      expect(mockBulkDelete.mock.calls).toEqual([
        [["type-b-0"], { apiBaseUrl: "fake-api", resourceType: "type-b" }],
        [
          ["type-a-0", "type-a-1"],
          { apiBaseUrl: "fake-api", resourceType: "type-a" }
        ]
      ]);
    });

    it("deletes the records created so far when a later create fails", async () => {
      const mockSave = jest
        .fn()
        .mockImplementationOnce(createdIds)
        .mockRejectedValueOnce(new Error("create failed"));
      const { saveWithPendingCreates, mockBulkDelete } = await setup(mockSave);
      const saveResources = jest.fn();

      await expect(saveWithPendingCreates(saveResources)).rejects.toThrow(
        "create failed"
      );

      expect(saveResources).not.toHaveBeenCalled();
      expect(mockBulkDelete.mock.calls).toEqual([
        [
          ["type-a-0", "type-a-1"],
          { apiBaseUrl: "fake-api", resourceType: "type-a" }
        ]
      ]);
    });
  });

  it("convertWorkbook", () => {
    jest.spyOn(ApiClientContext, "useApiClient").mockReturnValue({
      apiClient: {
        get: jest.fn().mockResolvedValue({})
      } as any,
      save: jest.fn()
    } as any);
    const { convertWorkbook } = getWorkbookConverter(mockConfig, "mockEntity");
    expect(convertWorkbook(mockWorkbookData, "cnc")).toEqual([
      {
        group: "cnc",
        relationships: {},
        type: "mock-entity",
        stringField: "string value1",
        booleanField: true,
        numberField: 123,
        objectField: {
          name: "object name 1",
          age: 12,
          address: {
            addressLine1: "object 1 address line 1",
            city: "object 1 address city",
            relationshipConfig: {
              linkOrCreateSetting: LinkOrCreateSetting.CREATE,
              type: "address",
              baseApiPath: "fake-api",
              hasGroup: true
            }
          },
          contact: {
            email: "sss@sss.com",
            name: "John",
            telephone: "11111111"
          },
          relationshipConfig: {
            baseApiPath: "fake-api",
            hasGroup: true,
            linkOrCreateSetting: LinkOrCreateSetting.LINK_OR_CREATE,
            type: "object-field"
          }
        },
        objectArrayField: [
          {
            relationshipConfig: {
              linkOrCreateSetting: LinkOrCreateSetting.LINK_OR_CREATE,
              type: "object-array",
              baseApiPath: "fake-api",
              hasGroup: true
            },
            name: "name1",
            age: 11,
            collector: {
              name: "Tom",
              age: 61
            }
          }
        ]
      }
    ]);
  });

  it("searchColumnMap", () => {
    const mockSave = jest
      .fn()
      .mockResolvedValue([
        { id: "newId", type: "object-field", name: "name1" }
      ]);
    jest.spyOn(ApiClientContext, "useApiClient").mockReturnValue({
      apiClient: {
        get: jest.fn().mockResolvedValue({})
      } as any,
      save: mockSave
    } as any);
    const { searchColumnMap } = getWorkbookConverter(mockConfig, "mockEntity");

    const mockWorkbookColumnMap: WorkbookColumnMap = {
      displayName: {
        fieldPath: "collectingEvent.collectors.displayName",
        showOnUI: true,
        mapRelationship: true,
        numOfUniqueValues: 3,
        valueMapping: {
          "collector 3": {
            id: "70875e43-c5e1-4381-bd20-f41aa88a0052",
            type: "person"
          },
          "collector 2": {
            id: "70875e43-c5e1-4381-bd20-f41aa88a0052",
            type: "person"
          },
          "collector 1": {
            id: "86c65bc9-ff2d-440d-8c63-3b6f928b2b69",
            type: "person"
          }
        },
        originalColumnName: "",
        multipleValueMappings: {}
      },
      name: {
        fieldPath: "collection.collectors.name",
        showOnUI: true,
        mapRelationship: true,
        numOfUniqueValues: 3,
        valueMapping: {
          coll1: {
            id: "06a0cf94-9c77-4ec3-a8c1-f7a8ea3ce304",
            type: "collection"
          },
          coll2: {
            id: "633dcb70-81c0-4c36-821b-4f5d8740615d",
            type: "collection"
          },
          coll3: {
            id: "633dcb70-81c0-4c36-821b-4f5d8740615d",
            type: "collection"
          }
        },
        originalColumnName: "",
        multipleValueMappings: {}
      }
    };

    expect(searchColumnMap("unkown property", mockWorkbookColumnMap)).toEqual(
      undefined
    );

    expect(
      searchColumnMap("collectingEvent.collectors", mockWorkbookColumnMap)
    ).toEqual({
      "collectingEvent.collectors.displayName": {
        "collector 3": {
          id: "70875e43-c5e1-4381-bd20-f41aa88a0052",
          type: "person"
        },
        "collector 2": {
          id: "70875e43-c5e1-4381-bd20-f41aa88a0052",
          type: "person"
        },
        "collector 1": {
          id: "86c65bc9-ff2d-440d-8c63-3b6f928b2b69",
          type: "person"
        }
      }
    });

    expect(
      searchColumnMap("collection.collectors", mockWorkbookColumnMap)
    ).toEqual({
      "collection.collectors.name": {
        coll1: {
          id: "06a0cf94-9c77-4ec3-a8c1-f7a8ea3ce304",
          type: "collection"
        },
        coll2: {
          id: "633dcb70-81c0-4c36-821b-4f5d8740615d",
          type: "collection"
        },
        coll3: {
          id: "633dcb70-81c0-4c36-821b-4f5d8740615d",
          type: "collection"
        }
      }
    });

    expect(searchColumnMap("collectors", mockWorkbookColumnMap)).toEqual({
      "collection.collectors.name": {
        coll1: {
          id: "06a0cf94-9c77-4ec3-a8c1-f7a8ea3ce304",
          type: "collection"
        },
        coll2: {
          id: "633dcb70-81c0-4c36-821b-4f5d8740615d",
          type: "collection"
        },
        coll3: {
          id: "633dcb70-81c0-4c36-821b-4f5d8740615d",
          type: "collection"
        }
      },
      "collectingEvent.collectors.displayName": {
        "collector 3": {
          id: "70875e43-c5e1-4381-bd20-f41aa88a0052",
          type: "person"
        },
        "collector 2": {
          id: "70875e43-c5e1-4381-bd20-f41aa88a0052",
          type: "person"
        },
        "collector 1": {
          id: "86c65bc9-ff2d-440d-8c63-3b6f928b2b69",
          type: "person"
        }
      }
    });
  });

  describe("Multi-select relationships (projects and preparedBy)", () => {
    it("linkRelationshipAttribute should handle multi-project selection with full objects", async () => {
      const mockSave = jest.fn();
      jest.spyOn(ApiClientContext, "useApiClient").mockReturnValue({
        apiClient: {
          get: jest.fn().mockResolvedValue({})
        } as any,
        save: mockSave
      } as any);
      const { linkRelationshipAttribute } = getWorkbookConverter(
        mockConfig,
        "mockEntity"
      );

      const mockResource: any = {
        relationshipConfig: {
          baseApiPath: "fake-api",
          hasGroup: true,
          type: "material-sample"
        },
        projects: [
          {
            name: "Project 1",
            relationshipConfig: {
              baseApiPath: "/collection-api",
              hasGroup: false,
              linkOrCreateSetting: LinkOrCreateSetting.LINK,
              type: "project"
            }
          },
          {
            name: "Project 2",
            relationshipConfig: {
              baseApiPath: "/collection-api",
              hasGroup: false,
              linkOrCreateSetting: LinkOrCreateSetting.LINK,
              type: "project"
            }
          }
        ]
      };

      const mockWorkbookColumnMap: WorkbookColumnMap = {
        "projects.name": {
          fieldPath: "projects.name",
          showOnUI: true,
          mapRelationship: true,
          valueMapping: {
            "Project 1": {
              id: "project-1-id",
              type: "project",
              name: "Project 1"
            },
            "Project 2": {
              id: "project-2-id",
              type: "project",
              name: "Project 2"
            }
          },
          numOfUniqueValues: 2,
          originalColumnName: "",
          multipleValueMappings: {}
        }
      };

      await linkRelationshipAttribute(
        mockResource,
        mockWorkbookColumnMap,
        "projects",
        "test-group"
      );

      // Verify that relationship data only contains {id, type}, not the full object
      expect(mockResource.relationships.projects.data).toEqual([
        { id: "project-1-id", type: "project" },
        { id: "project-2-id", type: "project" }
      ]);

      // Verify no extra fields like 'name' are included
      expect(mockResource.relationships.projects.data[0]).not.toHaveProperty(
        "name"
      );
      expect(mockResource.relationships.projects.data[1]).not.toHaveProperty(
        "name"
      );
    });

    it("linkRelationshipAttribute should handle multi-person selection (preparedBy) with full objects", async () => {
      const mockSave = jest.fn();
      jest.spyOn(ApiClientContext, "useApiClient").mockReturnValue({
        apiClient: {
          get: jest.fn().mockResolvedValue({})
        } as any,
        save: mockSave
      } as any);
      const { linkRelationshipAttribute } = getWorkbookConverter(
        mockConfig,
        "mockEntity"
      );

      const mockResource: any = {
        relationshipConfig: {
          baseApiPath: "fake-api",
          hasGroup: true,
          type: "material-sample"
        },
        preparedBy: [
          {
            displayName: "Person 1",
            relationshipConfig: {
              baseApiPath: "/agent-api",
              hasGroup: false,
              linkOrCreateSetting: LinkOrCreateSetting.LINK,
              type: "person"
            }
          },
          {
            displayName: "Person 2",
            relationshipConfig: {
              baseApiPath: "/agent-api",
              hasGroup: false,
              linkOrCreateSetting: LinkOrCreateSetting.LINK,
              type: "person"
            }
          }
        ]
      };

      const mockWorkbookColumnMap: WorkbookColumnMap = {
        "preparedBy.displayName": {
          fieldPath: "preparedBy.displayName",
          showOnUI: true,
          mapRelationship: true,
          valueMapping: {
            "Person 1": {
              id: "person-1-id",
              type: "person",
              displayName: "Person 1",
              email: "person1@example.com"
            } as any,
            "Person 2": {
              id: "person-2-id",
              type: "person",
              displayName: "Person 2",
              email: "person2@example.com"
            } as any
          },
          numOfUniqueValues: 2,
          originalColumnName: "",
          multipleValueMappings: {}
        }
      };

      await linkRelationshipAttribute(
        mockResource,
        mockWorkbookColumnMap,
        "preparedBy",
        "test-group"
      );

      // Verify that relationship data only contains {id, type}, not the full object
      expect(mockResource.relationships.preparedBy.data).toEqual([
        { id: "person-1-id", type: "person" },
        { id: "person-2-id", type: "person" }
      ]);

      // Verify no extra fields like 'displayName' or 'email' are included
      expect(mockResource.relationships.preparedBy.data[0]).not.toHaveProperty(
        "displayName"
      );
      expect(mockResource.relationships.preparedBy.data[0]).not.toHaveProperty(
        "email"
      );
      expect(mockResource.relationships.preparedBy.data[1]).not.toHaveProperty(
        "displayName"
      );
      expect(mockResource.relationships.preparedBy.data[1]).not.toHaveProperty(
        "email"
      );
    });

    it("linkRelationshipAttribute should handle numeric child values in a single relationship", async () => {
      jest.spyOn(ApiClientContext, "useApiClient").mockReturnValue({
        apiClient: {
          get: jest.fn().mockResolvedValue({})
        } as any,
        save: jest.fn()
      } as any);

      const { linkRelationshipAttribute } = getWorkbookConverter(
        mockConfig,
        "mockEntity"
      );

      const mockResource: any = {
        location: {
          code: 3500,
          relationshipConfig: {
            baseApiPath: "/collection-api",
            hasGroup: false,
            linkOrCreateSetting: LinkOrCreateSetting.LINK,
            type: "location"
          }
        }
      };

      const mockWorkbookColumnMap: WorkbookColumnMap = {
        "location.code": {
          fieldPath: "location.code",
          showOnUI: true,
          mapRelationship: true,
          valueMapping: {
            "3500": {
              id: "location-id",
              type: "location"
            } as any
          },
          numOfUniqueValues: 1,
          originalColumnName: "",
          multipleValueMappings: {}
        }
      };

      await linkRelationshipAttribute(
        mockResource,
        mockWorkbookColumnMap,
        "location",
        "test-group"
      );

      expect(mockResource.relationships.location.data).toEqual({
        id: "location-id",
        type: "location"
      });
    });

    it("linkRelationshipAttribute should handle numeric child values in an array relationship", async () => {
      jest.spyOn(ApiClientContext, "useApiClient").mockReturnValue({
        apiClient: {
          get: jest.fn().mockResolvedValue({})
        } as any,
        save: jest.fn()
      } as any);

      const { linkRelationshipAttribute } = getWorkbookConverter(
        mockConfig,
        "mockEntity"
      );

      const mockResource: any = {
        locations: [
          {
            code: 3500,
            relationshipConfig: {
              baseApiPath: "/collection-api",
              hasGroup: false,
              linkOrCreateSetting: LinkOrCreateSetting.LINK,
              type: "location"
            }
          }
        ]
      };

      const mockWorkbookColumnMap: WorkbookColumnMap = {
        "locations.code": {
          fieldPath: "locations.code",
          showOnUI: true,
          mapRelationship: true,
          valueMapping: {
            "3500": {
              id: "location-id",
              type: "location"
            } as any
          },
          numOfUniqueValues: 1,
          originalColumnName: "",
          multipleValueMappings: {}
        }
      };

      await linkRelationshipAttribute(
        mockResource,
        mockWorkbookColumnMap,
        "locations",
        "test-group"
      );

      expect(mockResource.relationships.locations.data).toEqual([
        {
          id: "location-id",
          type: "location"
        }
      ]);
    });

    it("linkRelationshipAttribute should strip extra fields from single relationship", async () => {
      const mockSave = jest.fn();
      jest.spyOn(ApiClientContext, "useApiClient").mockReturnValue({
        apiClient: {
          get: jest.fn().mockResolvedValue({})
        } as any,
        save: mockSave
      } as any);
      const { linkRelationshipAttribute } = getWorkbookConverter(
        mockConfig,
        "mockEntity"
      );

      const mockResource: any = {
        relationshipConfig: {
          baseApiPath: "fake-api",
          hasGroup: true,
          type: "material-sample"
        },
        collection: {
          name: "Test Collection",
          relationshipConfig: {
            baseApiPath: "/collection-api",
            hasGroup: false,
            linkOrCreateSetting: LinkOrCreateSetting.LINK,
            type: "collection"
          }
        }
      };

      const mockWorkbookColumnMap: WorkbookColumnMap = {
        "collection.name": {
          fieldPath: "collection.name",
          showOnUI: true,
          mapRelationship: true,
          valueMapping: {
            "Test Collection": {
              id: "collection-id",
              type: "collection",
              name: "Test Collection",
              code: "TC-001"
            } as any
          },
          numOfUniqueValues: 1,
          originalColumnName: "",
          multipleValueMappings: {}
        }
      };

      await linkRelationshipAttribute(
        mockResource,
        mockWorkbookColumnMap,
        "collection",
        "test-group"
      );

      // Verify that relationship data only contains {id, type}
      expect(mockResource.relationships.collection.data).toEqual({
        id: "collection-id",
        type: "collection"
      });

      // Verify no extra fields are included
      expect(mockResource.relationships.collection.data).not.toHaveProperty(
        "name"
      );
      expect(mockResource.relationships.collection.data).not.toHaveProperty(
        "code"
      );
    });

    it("linkRelationshipAttribute should handle array of relationships when valueToLink is an array", async () => {
      const mockSave = jest.fn();
      jest.spyOn(ApiClientContext, "useApiClient").mockReturnValue({
        apiClient: {
          get: jest.fn().mockResolvedValue({})
        } as any,
        save: mockSave
      } as any);
      const { linkRelationshipAttribute } = getWorkbookConverter(
        mockConfig,
        "mockEntity"
      );

      const mockResource: any = {
        relationshipConfig: {
          baseApiPath: "fake-api",
          hasGroup: true,
          type: "material-sample"
        },
        collectors: [
          {
            displayName: "Collector 1",
            relationshipConfig: {
              baseApiPath: "/agent-api",
              hasGroup: false,
              linkOrCreateSetting: LinkOrCreateSetting.LINK,
              type: "person"
            }
          }
        ]
      };

      const mockWorkbookColumnMap: WorkbookColumnMap = {
        "collectors.displayName": {
          fieldPath: "collectors.displayName",
          showOnUI: true,
          mapRelationship: true,
          valueMapping: {
            "Collector 1": [
              {
                id: "collector-1a-id",
                type: "person",
                displayName: "Collector 1",
                givenNames: "John"
              },
              {
                id: "collector-1b-id",
                type: "person",
                displayName: "Collector 1",
                givenNames: "Jane"
              }
            ] as any
          },
          numOfUniqueValues: 1,
          originalColumnName: "",
          multipleValueMappings: {}
        }
      };

      await linkRelationshipAttribute(
        mockResource,
        mockWorkbookColumnMap,
        "collectors",
        "test-group"
      );

      // When valueToLink is an array, all items should be included and stripped to {id, type}
      expect(mockResource.relationships.collectors.data).toEqual([
        { id: "collector-1a-id", type: "person" },
        { id: "collector-1b-id", type: "person" }
      ]);

      // Verify no extra fields are included
      expect(mockResource.relationships.collectors.data[0]).not.toHaveProperty(
        "displayName"
      );
      expect(mockResource.relationships.collectors.data[0]).not.toHaveProperty(
        "givenNames"
      );
      expect(mockResource.relationships.collectors.data[1]).not.toHaveProperty(
        "displayName"
      );
      expect(mockResource.relationships.collectors.data[1]).not.toHaveProperty(
        "givenNames"
      );
    });

    it.each([
      ["label.jpg", [{ id: "label-id", type: "metadata" }]],
      [
        "label.jpg; lichen, detail.tiff; label.jpg",
        [
          { id: "label-id", type: "metadata" },
          { id: "lichen-id", type: "metadata" }
        ]
      ]
    ])(
      "linkRelationshipAttribute should link attachment filenames from %s",
      async (cellValue, expected) => {
        jest.spyOn(ApiClientContext, "useApiClient").mockReturnValue({
          apiClient: {
            get: jest.fn().mockResolvedValue({})
          } as any,
          save: jest.fn()
        } as any);

        const { linkRelationshipAttribute } = getWorkbookConverter(
          mockConfig,
          "mockEntity"
        );

        const mockResource: any = {
          attachment: [
            {
              name: cellValue,
              relationshipConfig: {
                baseApiPath: "/objectstore-api",
                hasGroup: false,
                linkOrCreateSetting: LinkOrCreateSetting.LINK,
                type: "metadata"
              }
            }
          ]
        };

        const mockWorkbookColumnMap: WorkbookColumnMap = {
          "attachment.name": {
            fieldPath: "attachment.name",
            showOnUI: true,
            mapRelationship: true,
            valueMapping: {
              label_jpg: { id: "label-id", type: "metadata" },
              "lichen, detail_tiff": {
                id: "lichen-id",
                type: "metadata"
              }
            },
            numOfUniqueValues: 2,
            originalColumnName: "Attachments",
            multipleValueMappings: {}
          }
        };

        await linkRelationshipAttribute(
          mockResource,
          mockWorkbookColumnMap,
          "attachment",
          "test-group"
        );

        expect(mockResource.relationships.attachment.data).toEqual(expected);
        expect(mockResource.attachment).toBeUndefined();
      }
    );

    it("linkRelationshipAttribute should link each individually mapped person in a multi-value cell", async () => {
      jest.spyOn(ApiClientContext, "useApiClient").mockReturnValue({
        apiClient: {
          get: jest.fn().mockResolvedValue({})
        } as any,
        save: jest.fn()
      } as any);
      const { linkRelationshipAttribute } = getWorkbookConverter(
        mockConfig,
        "mockEntity"
      );

      const mockResource: any = {
        preparedBy: [
          {
            displayName: "Person A; Person B; Unmapped Org; Person A2.",
            relationshipConfig: {
              baseApiPath: "/agent-api",
              hasGroup: false,
              linkOrCreateSetting: LinkOrCreateSetting.LINK,
              type: "person"
            }
          }
        ]
      };

      const mockWorkbookColumnMap: WorkbookColumnMap = {
        "preparedBy.displayName": {
          fieldPath: "preparedBy.displayName",
          showOnUI: true,
          mapRelationship: true,
          valueMapping: {
            "Person A": {
              id: "person-a-id",
              type: "person",
              displayName: "Person A"
            } as any,
            "Person B": { id: "person-b-id", type: "person" },
            // Mapped to the same person as "Person A", should not be duplicated
            "Person A2_": { id: "person-a-id", type: "person" }
          },
          numOfUniqueValues: 4,
          originalColumnName: "",
          multipleValueMappings: {}
        }
      };

      await linkRelationshipAttribute(
        mockResource,
        mockWorkbookColumnMap,
        "preparedBy",
        "test-group"
      );

      expect(mockResource.relationships.preparedBy.data).toEqual([
        { id: "person-a-id", type: "person" },
        { id: "person-b-id", type: "person" }
      ]);
      expect(mockResource.preparedBy).toBeUndefined();
    });

    it("linkRelationshipAttribute should remove the attribute when no person in a multi-value cell is mapped", async () => {
      jest.spyOn(ApiClientContext, "useApiClient").mockReturnValue({
        apiClient: {
          get: jest.fn().mockResolvedValue({})
        } as any,
        save: jest.fn()
      } as any);
      const { linkRelationshipAttribute } = getWorkbookConverter(
        mockConfig,
        "mockEntity"
      );

      const mockResource: any = {
        preparedBy: [
          {
            displayName: "Unmapped 1; Unmapped 2",
            relationshipConfig: {
              baseApiPath: "/agent-api",
              hasGroup: false,
              linkOrCreateSetting: LinkOrCreateSetting.LINK,
              type: "person"
            }
          }
        ]
      };

      const mockWorkbookColumnMap: WorkbookColumnMap = {
        "preparedBy.displayName": {
          fieldPath: "preparedBy.displayName",
          showOnUI: true,
          mapRelationship: true,
          valueMapping: {},
          numOfUniqueValues: 2,
          originalColumnName: "",
          multipleValueMappings: {}
        }
      };

      await linkRelationshipAttribute(
        mockResource,
        mockWorkbookColumnMap,
        "preparedBy",
        "test-group"
      );

      expect(mockResource.preparedBy).toBeUndefined();
      expect(mockResource.relationships).toBeUndefined();
    });

    it("linkRelationshipAttribute should set uuids for each mapped determiner in a multi-value cell", async () => {
      jest.spyOn(ApiClientContext, "useApiClient").mockReturnValue({
        apiClient: {
          get: jest.fn().mockResolvedValue({})
        } as any,
        save: jest.fn()
      } as any);
      const { linkRelationshipAttribute } = getWorkbookConverter(
        mockConfig,
        "mockEntity"
      );

      const mockDetermination: any = {
        determiner: [
          {
            displayName: "Person A; Person B",
            relationshipConfig: {
              baseApiPath: "/agent-api",
              hasGroup: false,
              linkOrCreateSetting: LinkOrCreateSetting.LINK_UUID_ONLY,
              type: "person"
            }
          }
        ]
      };

      const mockWorkbookColumnMap: WorkbookColumnMap = {
        "organism.determination.determiner.displayName": {
          fieldPath: "organism.determination.determiner.displayName",
          showOnUI: true,
          mapRelationship: true,
          valueMapping: {
            "Person A": { id: "person-a-id", type: "person" },
            "Person B": { id: "person-b-id", type: "person" }
          },
          numOfUniqueValues: 2,
          originalColumnName: "",
          multipleValueMappings: {}
        }
      };

      await linkRelationshipAttribute(
        mockDetermination,
        mockWorkbookColumnMap,
        "organism.determination.determiner",
        "test-group"
      );

      expect(mockDetermination.determiner).toEqual([
        "person-a-id",
        "person-b-id"
      ]);
    });

    it("linkRelationshipAttribute should link 'Last, First' names and comma separated names in a multi-value cell", async () => {
      jest.spyOn(ApiClientContext, "useApiClient").mockReturnValue({
        apiClient: {
          get: jest.fn().mockResolvedValue({})
        } as any,
        save: jest.fn()
      } as any);
      const { linkRelationshipAttribute } = getWorkbookConverter(
        mockConfig,
        "mockEntity"
      );

      const mockResource: any = {
        preparedBy: [
          {
            displayName: "Cardinal, Sophie; Brandon Andre, John Doe",
            relationshipConfig: {
              baseApiPath: "/agent-api",
              hasGroup: false,
              linkOrCreateSetting: LinkOrCreateSetting.LINK,
              type: "person"
            }
          }
        ]
      };

      const mockWorkbookColumnMap: WorkbookColumnMap = {
        "preparedBy.displayName": {
          fieldPath: "preparedBy.displayName",
          showOnUI: true,
          mapRelationship: true,
          valueMapping: {
            "Cardinal, Sophie": { id: "sophie-cardinal-id", type: "person" },
            "Brandon Andre": { id: "brandon-andre-id", type: "person" },
            "John Doe": { id: "john-doe-id", type: "person" }
          },
          numOfUniqueValues: 3,
          originalColumnName: "",
          multipleValueMappings: {}
        }
      };

      await linkRelationshipAttribute(
        mockResource,
        mockWorkbookColumnMap,
        "preparedBy",
        "test-group"
      );

      expect(mockResource.relationships.preparedBy.data).toEqual([
        { id: "sophie-cardinal-id", type: "person" },
        { id: "brandon-andre-id", type: "person" },
        { id: "john-doe-id", type: "person" }
      ]);
    });

    it("linkRelationshipAttribute should split a cell the same way as the mapped values", async () => {
      jest.spyOn(ApiClientContext, "useApiClient").mockReturnValue({
        apiClient: {
          get: jest.fn().mockResolvedValue({})
        } as any,
        save: jest.fn()
      } as any);
      const { linkRelationshipAttribute } = getWorkbookConverter(
        mockConfig,
        "mockEntity"
      );

      const mockResource: any = {
        preparedBy: [
          {
            // "van der Berg, Anna" is a single person, "Smith, John Doe" is two people
            displayName: "van der Berg, Anna; Smith, John Doe",
            relationshipConfig: {
              baseApiPath: "/agent-api",
              hasGroup: false,
              linkOrCreateSetting: LinkOrCreateSetting.LINK,
              type: "person"
            }
          }
        ]
      };

      const mockWorkbookColumnMap: WorkbookColumnMap = {
        "preparedBy.displayName": {
          fieldPath: "preparedBy.displayName",
          showOnUI: true,
          mapRelationship: true,
          valueMapping: {
            "van der Berg, Anna": { id: "anna-id", type: "person" },
            Smith: { id: "smith-id", type: "person" },
            "John Doe": { id: "john-doe-id", type: "person" }
          },
          numOfUniqueValues: 3,
          originalColumnName: "",
          multipleValueMappings: {}
        }
      };

      await linkRelationshipAttribute(
        mockResource,
        mockWorkbookColumnMap,
        "preparedBy",
        "test-group"
      );

      expect(mockResource.relationships.preparedBy.data).toEqual([
        { id: "anna-id", type: "person" },
        { id: "smith-id", type: "person" },
        { id: "john-doe-id", type: "person" }
      ]);
    });
  });
});
