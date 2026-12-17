import { useDinaIntl } from "@dina-ui/intl/dina-ui-intl";
import _ from "lodash";
import { useDinaFormContext } from "../formik-connected/DinaForm";
import { TextField } from "../formik-connected/TextField";
import { useInstanceContext } from "../instance/InstanceContextProvider";

export interface MultilingualTextFieldsProps {
  /** Form field holding the { [iso]: text } map, e.g. "multilingualTitle". */
  name: string;

  /** Each field's label is the message `${labelPrefix}.${iso}`, e.g. "field_title". */
  labelPrefix: string;

  /** Used for description fields to show more lines in the text area. */
  multiLines?: boolean;

  /** Column class applied to each field. */
  className?: string;
}

/**
 * One text field per language supported by the instance, plus one for any
 * other language the record already has a value for, so it stays editable.
 *
 * Will be rendered in a row, with each language field taking up the specified
 * column class.
 */
export function MultilingualTextFields({
  name,
  labelPrefix,
  multiLines,
  className = "col-md-6"
}: MultilingualTextFieldsProps) {
  const { formatMessage } = useDinaIntl();
  const { initialValues } = useDinaFormContext();
  const instanceContext = useInstanceContext();

  const languages = _.uniq([
    ...(instanceContext?.supportedLanguages || "en")
      .split(",")
      .map((iso) => iso.trim()),
    ...Object.keys(_.get(initialValues, name) ?? {})
  ]);

  return (
    <div className="row">
      {languages.map((iso) => (
        <TextField
          key={iso}
          className={`${className} ${iso}-${name}`}
          name={`${name}.${iso}`}
          label={formatMessage(`${labelPrefix}.${iso}` as any)}
          multiLines={multiLines}
        />
      ))}
    </div>
  );
}
