// Edit this file for each study, then run: node tools/build.js

// Shared 30-day frequency scale; "Multiple times a day" is only on the communication items.
function frequencyOptions(includeMultipleDaily) {

    var labels = [

        "Not in the past 30 days",
        "Less than once a week",
        "Once a week",
        "Twice a week",
        "3 times a week",
        "4 times a week",
        "5 times a week",
        "6 times a week",
        "Daily"

    ];

    if (includeMultipleDaily) {

        labels.push("Multiple times a day");

    }

    return labels.map(function (label, value) {

        return {

            value: value,
            label: label

        };

    });

}

// Q17, Q22a and Q22b ask only about peers the participant is connected to on social media
// and saw post about alcohol at least once in Q18-21 (any answer above "Not in the past 30 days").
var POSTERS_SEEN = [

    {

        question: "social_connected"

    },

    {

        question: ["post_videos", "post_photos", "post_comments", "post_general"],
        values: [1, 2, 3, 4, 5, 6, 7, 8]

    }

];

var GENSI_CONFIG = {

    minPeers: 5,
    maxPeers: 10,
    maxNameLength: 20,

    // false = a warning the participant can click past; true = they cannot continue.
    requireMinPeers: false,
    requireAnswers: false,

    // Qualtrics' Simple layout stores JS-set data under "__js_"; use "" for older layouts.
    fieldPrefix: "__js_",

    text: {

        namesTitle: "People you spend time with",
        namesPrompt: "Below, please list the {min}-{max} people who you spend the most time with socially and consider friends (e.g., someone you would go with to a party and not just see at a party), including other Fairfield students and non-Fairfield friends or peers.",
        namesInstruction: "Use a first name or a nickname, one person per box (this information is not stored as data; it will just be used in the next several questions. The researchers will not be able to view the names you enter.)",
        namesNotes: [

            "You will be asked some specific questions about these people on the next pages",
            "You can name up to 10 individuals, but you don't have to use all 10 spaces",
            "Answering questions about people who you spend time with socially enables us to understand more about social connections - this is critical to the success of the study"

        ],
        namePlaceholder: "First name",
        peerLabel: "Person {n}",

        duplicateHint: "Same name as another box",
        duplicateMessage: "You entered \"{name}\" more than once. Are these different people?",
        duplicateKeep: "Yes, different people",
        duplicateEdit: "No, let me fix it",

        fewPeersMessage: "You listed {count}, and we are hoping for at least {min}. If you can think of anyone else, please add them.",
        fewPeersBlocked: "Please list at least {min} people to continue.",
        fewPeersContinue: "Continue anyway",
        fewPeersEdit: "Add more",

        noPeers: "Please enter at least one name to continue.",
        incompleteMessage: "You have not answered for everyone. Would you like to go back and finish?",
        incompleteBlocked: "Please answer for everyone to continue.",
        incompleteContinue: "Continue anyway",
        incompleteEdit: "Go back",

        dragHint: "Drag each name into a box, or tap a name and then a box.",
        numberHint: "Enter a whole number from {min} to {max}",
        waitLabel: "{next} ({seconds})",

        ok: "OK",
        back: "Back",
        next: "Next",
        finish: "Finish",
        unplaced: "Not placed yet",
        leaveWarning: "If you leave now, your answers on this page will be lost."

    },

    // Ids become column names. forPeers asks only about peers an earlier answer qualifies
    // (a list of conditions must all hold; a condition naming several questions needs any one);
    // **text** in a prompt or bullet is shown in bold;
    // showIf hides a whole question unless an outside Embedded Data field is above a number.
    questions: [

        {

            id: "relationship",
            type: "dragBoxes",
            prompt: "Which category best describes your relationship with each person?",
            options: [

                {

                    value: 1,
                    label: "Other Fairfield student"

                },

                {

                    value: 2,
                    label: "Non-Fairfield peer (e.g. friend, significant other)"

                },

                {

                    value: 3,
                    label: "Sibling"

                },

                {

                    value: 4,
                    label: "Other"

                }

            ]

        },

        {

            id: "relationship_other",
            type: "text",
            prompt: "Who is this person to you?",
            forPeers: {

                question: "relationship",
                values: [4]

            }

        },

        {

            id: "relationship_type",
            type: "dragBoxes",
            prompt: "Which category best describes your relationship with each person?",
            // Only Other Fairfield students and Non-Fairfield peers; siblings and "Other" skip it.
            forPeers: {

                question: "relationship",
                values: [1, 2]

            },
            options: [

                {

                    value: 1,
                    label: "Friend"

                },

                {

                    value: 2,
                    label: "Roommate"

                },

                {

                    value: 3,
                    label: "Romantic partner"

                },

                {

                    value: 4,
                    label: "Sexual partner"

                },

                {

                    value: 5,
                    label: "Teammate on sports team"

                },

                {

                    value: 6,
                    label: "Both members of same student activity/club"

                },

                {

                    value: 7,
                    label: "Someone I take a class with"

                },

                {

                    value: 8,
                    label: "Co-worker"

                },

                {

                    value: 9,
                    label: "Other"

                }

            ]

        },

        {

            id: "relationship_type_other",
            type: "text",
            prompt: "Who is this person to you?",
            forPeers: {

                question: "relationship_type",
                values: [9]

            }

        },

        {

            id: "closeness",
            type: "dragBoxes",
            prompt: "How close do you feel to each person?",
            options: [

                {

                    value: 0,
                    label: "Not at all close"

                },

                {

                    value: 1,
                    label: "Not very close"

                },

                {

                    value: 2,
                    label: "Somewhat close"

                },

                {

                    value: 3,
                    label: "Close"

                },

                {

                    value: 4,
                    label: "Very close"

                },

                {

                    value: 5,
                    label: "Extremely close"

                }

            ]

        },

        {

            id: "knows",
            type: "ties",
            prompt: "Who among these people knows {name}? Select everyone that applies."

        },

        {

            id: "comm_mode",
            type: "checkboxes",
            prompt: "In the past 30 days, how have you communicated with {name}? Select all that apply.",
            options: [

                {

                    value: 1,
                    label: "In-person"

                },

                {

                    value: 2,
                    label: "Text message"

                },

                {

                    value: 3,
                    label: "Social media"

                },

                {

                    value: 4,
                    label: "Phone call"

                },

                {

                    value: 5,
                    label: "Video call"

                }

            ]

        },

        {

            id: "freq_inperson",
            type: "choice",
            prompt: "In the past 30 days, how often have you communicated with {name} in-person?",
            forPeers: {

                question: "comm_mode",
                values: [1]

            },
            options: frequencyOptions(true)

        },

        {

            id: "freq_digital",
            type: "choice",
            prompt: "In the past 30 days, how often have you communicated with {name} digitally (i.e., text message, social media, phone call, video call)?",
            forPeers: {

                question: "comm_mode",
                values: [2, 3, 4, 5]

            },
            options: frequencyOptions(true)

        },

        {

            id: "age",
            type: "number",
            prompt: "How old is each person?",
            min: 1,
            max: 120

        },

        {

            id: "gender",
            type: "dragBoxes",
            prompt: "What is the gender of each person?",
            options: [

                {

                    value: 1,
                    label: "Man (cis- or trans)"

                },

                {

                    value: 2,
                    label: "Woman (cis- or trans)"

                },

                {

                    value: 3,
                    label: "Genderqueer / Gender non-conforming / Non-binary"

                },

                {

                    value: 4,
                    label: "I don’t know"

                }

            ]

        },

        {

            id: "alcohol_intro",
            type: "info",
            prompt: "The following questions ask you to estimate the alcohol use behavior of the people with whom you said you socialize. Please keep in mind:",
            bullets: [

                "We ask these questions because we are interested in how behaviors are related in social networks.",
                "**Your identity and the identities of the people you describe will remain anonymous.**",
                "We are not interested in the behaviors of any one individual.",
                "In other words, your individual impressions of other people will not be analyzed.",
                "We hope this and the many privacy and confidentiality protections we have in place make you feel comfortable to answer these questions honestly."

            ],
            minSeconds: 10

        },

        {

            id: "drink_freq",
            type: "dragBoxes",
            prompt: "In the past 30 days, how frequently do you think each person has drunk alcohol?",
            options: frequencyOptions(false)

        },

        {

            id: "binge_freq",
            type: "dragBoxes",
            prompt: "In the past 30 days, how frequently do you think each person had five or more drinks on one occasion?",
            options: frequencyOptions(false)

        },

        {

            id: "drink_confidence",
            type: "dragBoxes",
            prompt: "How confident are you of your estimate of each person’s drinking?",
            options: [

                {

                    value: 0,
                    label: "Not at all confident"

                },

                {

                    value: 1,
                    label: "Not very confident"

                },

                {

                    value: 2,
                    label: "Somewhat confident"

                },

                {

                    value: 3,
                    label: "Confident"

                },

                {

                    value: 4,
                    label: "Very confident"

                },

                {

                    value: 5,
                    label: "Extremely confident"

                }

            ]

        },

        {

            id: "around_drinking",
            type: "dragBoxes",
            prompt: "In the past 30 days, how often were you around each person when they were drinking (whether or not you were drinking)?",
            options: frequencyOptions(false)

        },

        {

            id: "drink_with",
            type: "dragBoxes",
            prompt: "In the past 30 days, how often did you drink with each person (while both of you were drinking)?",
            // Set in Survey Flow from the participant's own drinking items; self_drinks or Self_Drinks both work.
            showIf: {

                field: "self_drinks",
                above: 0

            },
            options: frequencyOptions(false)

        },

        {

            id: "social_connected",
            type: "clickSelect",
            prompt: "Select everyone that you are connected with on social media."

        },

        {

            id: "post_videos",
            type: "dragBoxes",
            prompt: "In the past 30 days, how often did you see each person post videos where they were using alcohol on social media?",
            options: frequencyOptions(false)

        },

        {

            id: "post_photos",
            type: "dragBoxes",
            prompt: "In the past 30 days, how often did you see each person post photos where they were using alcohol on social media?",
            options: frequencyOptions(false)

        },

        {

            id: "post_comments",
            type: "dragBoxes",
            prompt: "In the past 30 days, how often did you see each person post comments where they were talking about using alcohol on social media?",
            options: frequencyOptions(false)

        },

        {

            id: "post_general",
            type: "dragBoxes",
            prompt: "In the past 30 days, how often did you see each person post or share general content about alcohol on social media, **where the person themself was not featured**. For example, memes, reposts of other user-generated content, movie clips, adverts, or music videos.",
            options: frequencyOptions(false)

        },

        {

            // Q17: only peers connected on social media (Q16) whose posts were seen in Q18-21.
            id: "post_platforms",
            type: "checkboxes",
            prompt: "On which platforms did you see {name}'s alcohol-related posts? Select all that apply.",
            forPeers: POSTERS_SEEN,
            options: [

                {

                    value: 1,
                    label: "Facebook"

                },

                {

                    value: 2,
                    label: "Instagram"

                },

                {

                    value: 3,
                    label: "Snapchat"

                },

                {

                    value: 4,
                    label: "TikTok"

                },

                {

                    value: 5,
                    label: "Twitter/X"

                },

                {

                    value: 6,
                    label: "Other",
                    textEntry: true

                }

            ]

        },

        {

            // Q22a
            id: "post_portrayal",
            type: "choice",
            prompt: "When {name} posts about alcohol, how do the posts usually portray drinking?",
            forPeers: POSTERS_SEEN,
            options: [

                {

                    value: 1,
                    label: "Very negatively (for example, regret, getting sick, consequences)"

                },

                {

                    value: 2,
                    label: "Somewhat negatively"

                },

                {

                    value: 3,
                    label: "Neutral (shows or mentions alcohol only)"

                },

                {

                    value: 4,
                    label: "Somewhat positively"

                },

                {

                    value: 5,
                    label: "Very positively (for example, fun, glamorous)"

                }

            ]

        },

        {

            id: "post_feelings",
            type: "dragBoxes",
            prompt: "To what extent did you feel positively or negatively about the alcohol-related videos, photos, comments, or other content each person posted or shared?",
            options: [

                {

                    value: 1,
                    label: "Very negatively"

                },

                {

                    value: 2,
                    label: "Somewhat negatively"

                },

                {

                    value: 3,
                    label: "Neutral"

                },

                {

                    value: 4,
                    label: "Somewhat positively"

                },

                {

                    value: 5,
                    label: "Very positively"

                }

            ]

        },

        {

            // Q22b: one grid per peer; each row is its own column, peerN_post_actions_<row>.
            id: "post_actions",
            type: "grid",
            prompt: "In the past 30 days, how often did you do each of these in response to {name}'s alcohol-related posts?",
            forPeers: POSTERS_SEEN,
            rows: [

                {

                    value: 1,
                    label: "Like or react"

                },

                {

                    value: 2,
                    label: "Comment"

                },

                {

                    value: 3,
                    label: "Share or repost"

                },

                {

                    value: 4,
                    label: "Send a private message"

                }

            ],
            options: [

                {

                    value: 1,
                    label: "Never"

                },

                {

                    value: 2,
                    label: "Rarely"

                },

                {

                    value: 3,
                    label: "Sometimes"

                },

                {

                    value: 4,
                    label: "Often"

                },

                {

                    value: 5,
                    label: "Very often"

                }

            ]

        },

        {

            // One answer per participant, not per peer.
            id: "post_reaction_text",
            type: "textarea",
            prompt: "If friends are posting about alcohol, how does that make you feel about drinking alcohol? Please provide as much detail as possible. **Please do not include names or identifying details.**"

        }

    ]

};

if (typeof module !== "undefined") {

    module.exports = GENSI_CONFIG;

}
