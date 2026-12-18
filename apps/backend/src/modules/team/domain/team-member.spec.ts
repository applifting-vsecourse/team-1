import type { ErrorCode } from "@/shared/errors/error-code"
import { decideTeamMember, type TeamMemberInput } from "./team-member"

const terms = new Set(["t1", "t2"])
const input = (overrides: Partial<TeamMemberInput> = {}): TeamMemberInput => ({
  name: "Jana Nováková",
  function: "Zdravotnice",
  gender: "FEMALE",
  termIds: ["t1"],
  ...overrides,
})

describe("decideTeamMember", () => {
  it("stores the trimmed member with blank contact as null and each term once", () => {
    expect(
      decideTeamMember(
        input({
          name: "  Jana  ",
          email: " ",
          phone: "+420 777 123 456",
          termIds: ["t1", "t1", "t2"],
        }),
        terms,
      ),
    ).toEqual({
      data: {
        name: "Jana",
        function: "Zdravotnice",
        email: null,
        phone: "+420 777 123 456",
        gender: "FEMALE",
        termIds: ["t1", "t2"],
      },
    })
  })

  it.each<[Partial<TeamMemberInput>, ErrorCode]>([
    [{ name: "  " }, "TEAM_MEMBER_NAME_REQUIRED"],
    [{ function: "" }, "TEAM_MEMBER_FUNCTION_REQUIRED"],
    [{ termIds: [] }, "TEAM_MEMBER_TERM_REQUIRED"],
    [{ termIds: ["t1", "elsewhere"] }, "TEAM_MEMBER_TERM_NOT_IN_EVENT"],
  ])("rejects %j with %s", (overrides, error) => {
    expect(decideTeamMember(input(overrides), terms)).toEqual({ error })
  })

  it("reports the first problem in the order the form shows them", () => {
    expect(decideTeamMember(input({ name: "", function: "", termIds: [] }), terms)).toEqual({
      error: "TEAM_MEMBER_NAME_REQUIRED",
    })
  })
})
