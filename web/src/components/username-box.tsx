import { FieldDescription } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { USERNAME_MAX, USERNAME_PATTERN } from "@/lib/username";

/** Where a username is picked: when signing up, and later under Account. */
export const UsernameBox = ({
  autoFocus,
  defaultValue,
  isInvalid,
}: {
  autoFocus?: boolean;
  defaultValue?: string;
  isInvalid?: boolean;
}) => (
  <>
    <InputGroup>
      <InputGroupAddon>
        <InputGroupText>@</InputGroupText>
      </InputGroupAddon>
      <InputGroupInput
        aria-describedby="new-username-hint"
        aria-invalid={isInvalid || undefined}
        autoCapitalize="none"
        // The email is what people sign in with, so password managers must not save this instead.
        autoComplete="off"
        autoFocus={autoFocus}
        defaultValue={defaultValue}
        id="new-username"
        maxLength={USERNAME_MAX}
        name="new-username"
        pattern={USERNAME_PATTERN}
        required
        spellCheck={false}
        title="3 to 20 letters, numbers, dots or underscores"
      />
    </InputGroup>
    <FieldDescription id="new-username-hint">
      Friends type this to invite you. 3 to 20 letters, numbers, dots or underscores.
    </FieldDescription>
  </>
);
