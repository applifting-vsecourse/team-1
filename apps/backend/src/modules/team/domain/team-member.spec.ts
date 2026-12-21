import type { ErrorCode } from "@/shared/errors/error-code"
import { decideTeamMember, type TeamMemberEvent, type TeamMemberInput } from "./team-member"

const event: TeamMemberEvent = {
  activeTermIds: new Set(["t1", "t2"]),
  mealOptionIds: new Set(["vegetarian"]),
}
const input = (overrides: Partial<TeamMemberInput> = {}): TeamMemberInput => ({
  name: "Jana Nováková",
  function: "Zdravotnice",
  email: "jana@example.cz",
  gender: "FEMALE",
  termIds: ["t1"],
  ...overrides,
})

describe("decideTeamMember", () => {
  it("stores the trimmed member with blank optional values as null and each id once", () => {
    expect(
      decideTeamMember(
        input({
          name: "  Jana  ",
          email: " ",
          phone: "+420 777 123 456",
          termIds: ["t1", "t1", "t2"],
          mealOptionIds: ["vegetarian", "vegetarian"],
          allergies: "  ",
        }),
        event,
      ),
    ).toEqual({
      data: {
        name: "Jana",
        function: "Zdravotnice",
        email: null,
        phone: "+420 777 123 456",
        gender: "FEMALE",
        termIds: ["t1", "t2"],
        mealOptionIds: ["vegetarian"],
        allergies: null,
      },
    })
  })

  it("takes one contact, either e-mail or phone, and needs at least one", () => {
    expect(decideTeamMember(input({ email: null, phone: "777 123 456" }), event)).toMatchObject({
      data: { email: null, phone: "777 123 456" },
    })
    expect(decideTeamMember(input({ email: " ", phone: null }), event)).toEqual({
      error: "TEAM_MEMBER_CONTACT_REQUIRED",
    })
  })

  it.each<[Partial<TeamMemberInput>, ErrorCode]>([
    [{ name: "  " }, "TEAM_MEMBER_NAME_REQUIRED"],
    [{ function: "" }, "TEAM_MEMBER_FUNCTION_REQUIRED"],
    [{ termIds: [] }, "TEAM_MEMBER_TERM_REQUIRED"],
    [{ termIds: ["t1", "elsewhere"] }, "TEAM_MEMBER_TERM_NOT_IN_EVENT"],
    [{ mealOptionIds: ["foreign"] }, "TEAM_MEMBER_MEAL_OPTION_INVALID"],
  ])("rejects %j with %s", (overrides, error) => {
    expect(decideTeamMember(input(overrides), event)).toEqual({ error })
  })

  it("reports the first problem in the order the form shows them", () => {
    expect(
      decideTeamMember(input({ name: "", function: "", email: null, termIds: [] }), event),
    ).toEqual({ error: "TEAM_MEMBER_NAME_REQUIRED" })
  })
})
