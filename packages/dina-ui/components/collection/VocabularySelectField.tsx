import { FieldWrapper, FieldWrapperProps, Z_INDEX } from "common-ui";
import _ from "lodash";
import Select, { GroupBase } from "react-select";
import CreatableSelect, { CreatableProps } from "react-select/creatable";
import { useDinaIntl } from "../../intl/dina-ui-intl";
import useVocabularyOptions from "./useVocabularyOptions";
import { VocabularyElement } from "packages/dina-ui/types/collection-api";

export interface VocabularySelectFieldProps extends FieldWrapperProps {
  path: string;
  isMulti?: boolean;
  selectProps?: Partial<
    CreatableProps<VocabularyOption, true, GroupBase<VocabularyOption>>
  >;
  isDisabled?: boolean;
  canAdd?: boolean;
}

export interface VocabularyOption {
  label: string;
  value: string;
}

/**
 * Multi-select field backed by the vocabulary endpoint.
 * Allows the user to add options not found from the list, unless canAdd is set to false.
 * Sets value to option's value (the key of the vocabulary element) when an option is selected.
 */
export function VocabularySelectField({
  path,
  selectProps,
  isMulti,
  isDisabled,
  canAdd = true,
  ...labelWrapperProps
}: VocabularySelectFieldProps) {
  const { formatMessage } = useDinaIntl();
  const { loading, toOption, vocabOptions } = useVocabularyOptions({ path });

  return (
    <FieldWrapper
      // Re-initialize the component if the labels change:
      key={vocabOptions.map((option) => option.label).join()}
      readOnlyRender={(value) =>
        value && <VocabularyReadOnlyView path={path} value={value} />
      }
      {...labelWrapperProps}
    >
      {({ setValue, value, invalid, placeholder }) => {
        const selectValue =
          value &&
          (Array.isArray(value) ? value.map(toOption) : toOption(value));

        function setFormValue(
          selected: VocabularyOption | VocabularyOption[] | null
        ) {
          const newValue = Array.isArray(selected)
            ? selected.map((option) => option.value)
            : selected?.value ?? null;

          setValue(newValue);
        }

        return (
          <div className={invalid ? "is-invalid" : ""}>
            {canAdd ? (
              <CreatableSelect<VocabularyOption, boolean>
                isDisabled={isDisabled}
                isClearable={true}
                options={vocabOptions}
                isLoading={loading}
                isMulti={isMulti}
                onChange={setFormValue}
                value={selectValue}
                formatCreateLabel={(inputValue) => `Add "${inputValue}"`}
                placeholder={placeholder ?? formatMessage("selectOrType")}
                styles={{
                  menu: (base) => ({ ...base, zIndex: Z_INDEX.dropdown }),
                  control: (base) => ({
                    ...base,
                    ...(invalid && {
                      borderColor: "rgb(148, 26, 37)",
                      "&:hover": { borderColor: "rgb(148, 26, 37)" }
                    })
                  })
                }}
                classNamePrefix="react-select"
                {...selectProps}
              />
            ) : (
              <Select<VocabularyOption, boolean>
                isDisabled={isDisabled}
                isClearable={true}
                options={vocabOptions}
                isLoading={loading}
                isMulti={isMulti}
                onChange={setFormValue}
                value={selectValue}
                formatCreateLabel={(inputValue) => `Add "${inputValue}"`}
                placeholder={placeholder ?? formatMessage("typeHereToSearch")}
                styles={{
                  menu: (base) => ({ ...base, zIndex: Z_INDEX.dropdown }),
                  placeholder: (base) => ({ ...base, color: "#5c5c5c" }),
                  control: (base) => ({
                    ...base,
                    ...(invalid && {
                      borderColor: "rgb(148, 26, 37)",
                      "&:hover": { borderColor: "rgb(148, 26, 37)" }
                    })
                  })
                }}
                classNamePrefix="react-select"
                {...selectProps}
              />
            )}
          </div>
        );
      }}
    </FieldWrapper>
  );
}

/** Shows the values or labels if available. */
export function VocabularyReadOnlyView({ path, value }) {
  const { toOption } = useVocabularyOptions({ path });
  return value ? (
    <div>
      {_.castArray(value)
        .map((text) => toOption(text).label)
        .join(", ")}
    </div>
  ) : null;
}

export interface VocabularyFieldHeaderProps {
  vocabulary: VocabularyElement;
  referencedBy?: string;
}

export function VocabularyFieldHeader({
  vocabulary,
  referencedBy
}: VocabularyFieldHeaderProps) {
  const { locale } = useDinaIntl();
  const label =
    vocabulary?.multilingualTitle?.titles?.find(
      (title) => title.lang === locale
    )?.title ??
    (vocabulary.key || vocabulary.id);
  return (
    <>
      {referencedBy ? _.startCase(referencedBy) + " - " : ""}
      {_.startCase(label)}
    </>
  );
}
