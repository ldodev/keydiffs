import { homedir } from "node:os";

/** A shell turns `~` into the home folder, but tool arguments and config files never pass through one. */
export const expandHome = (path: string) => path.replace(/^~(?=$|[\\/])/, () => homedir());
