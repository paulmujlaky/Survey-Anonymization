var test = require("node:test");
var assert = require("node:assert");
var fs = require("fs");
var path = require("path");
var vm = require("vm");

var config = require("../src/config.js");
var core = require("../src/core.js");
var reshape = require("../tools/reshape_export.js").reshape;
var buildQsf = require("../tools/qsf.js");

var SENTINEL = "Zyxwinda";

function stateWithPeers() {

    return {

        peers: [

            {

                slot: 0,
                name: SENTINEL

            },

            {

                slot: 3,
                name: "Quilla"

            },

            {

                slot: 4,
                name: "quilla "

            }

        ],

        answers: {

            closeness: {

                0: 5,
                3: 2

            },

            comm_mode: {

                0: {

                    selected: [2],
                    text: ""

                },

                3: {

                    selected: [1, 3],
                    text: ""

                }

            },

            freq_inperson: {

                0: 6,
                3: 4

            },

            social_connected: {

                0: true

            },

            post_platforms: {

                0: {

                    selected: [2, 6],
                    text: "Discord "

                }

            },

            knows: {

                "0-4": true

            },

            // Peer 1 Fairfield student, peer 2 sibling, peer 3 non-Fairfield peer.
            relationship: {

                0: 1,
                3: 3,
                4: 2

            },

            relationship_type: {

                0: 9,
                3: 1,
                4: 5

            },

            relationship_type_other: {

                0: "Cousin's friend",
                3: "Stale"

            },

            post_general: {

                0: 0

            },

            // Peer 1 (connected) and peer 2 (not connected) were both seen posting.
            post_videos: {

                0: 2,
                3: 5

            },

            post_portrayal: {

                0: 4,
                3: 1

            },

            post_actions: {

                0: {

                    1: 3,
                    4: 1

                },

                3: {

                    1: 5

                }

            },

            post_feelings: {

                0: 5

            },

            post_reaction_text: {

                value: "  It makes me want to drink more  "

            }

        },

        confirmedPairs: [[3, 4]]

    };

}

test("normalizeName ignores case, spacing and accents", function () {

    assert.strictEqual(core.normalizeName("  JOSÉ   Maria "), core.normalizeName("jose maria"));

});

test("findDuplicatePairs reports every matching pair", function () {

    var peers = [

        {

            slot: 0,
            name: "Ana"

        },

        {

            slot: 1,
            name: "ana"

        },

        {

            slot: 2,
            name: "Bo"

        },

        {

            slot: 5,
            name: "ANA"

        }

    ];

    assert.deepStrictEqual(core.findDuplicatePairs(peers), [[0, 1], [0, 5], [1, 5]]);

});

test("record never contains a typed name", function () {

    var record = core.buildRecord(config, stateWithPeers());

    assert.ok(!JSON.stringify(record).toLowerCase().includes(SENTINEL.toLowerCase()));
    assert.ok(!JSON.stringify(record).toLowerCase().includes("quilla"));

});

test("peers are renumbered without gaps and blank rows do not shift answers", function () {

    var record = core.buildRecord(config, stateWithPeers());

    assert.strictEqual(record.peer_count, "3");
    assert.strictEqual(record.peer1, "peer1");
    assert.strictEqual(record.peer3, "peer3");
    assert.strictEqual(record.peer4, "");
    assert.strictEqual(record.peer1_closeness, "5");
    assert.strictEqual(record.peer2_closeness, "2");
    assert.strictEqual(record.peer3_closeness, "");
    assert.strictEqual(record.peer2_freq_inperson, "4");
    assert.strictEqual(record.peer1_social_connected, "1");
    assert.strictEqual(record.peer2_social_connected, "0");
    assert.strictEqual(record.knows_1_3, "1");
    assert.strictEqual(record.knows_1_2, "0");
    assert.strictEqual(record.same_name_pairs, "2-3");

});

test("unused peers are blank and every declared field is written", function () {

    var record = core.buildRecord(config, stateWithPeers());

    assert.deepStrictEqual(Object.keys(record).sort(), core.fieldNames(config).slice().sort());
    assert.strictEqual(record.peer4_closeness, "");
    assert.strictEqual(record.peer4_social_connected, "");
    assert.strictEqual(record.knows_3_4, "");
    assert.strictEqual(record.gensi_complete, "1");

});

test("follow-up questions are blank for peers the earlier answer did not qualify", function () {

    var record = core.buildRecord(config, stateWithPeers());

    // Peer 1 only texted, so the stale in-person answer must not be written.
    assert.strictEqual(record.peer1_freq_inperson, "");
    assert.strictEqual(record.peer1_comm_mode_1, "0");
    assert.strictEqual(record.peer1_comm_mode_2, "1");
    assert.strictEqual(record.peer2_comm_mode_3, "1");
    assert.strictEqual(record.peer3_comm_mode_1, "0");
    assert.strictEqual(record.peer1_post_platforms_2, "1");
    assert.strictEqual(record.peer1_post_platforms_6, "1");
    assert.strictEqual(record.peer1_post_platforms_6_text, "Discord");
    assert.strictEqual(record.peer2_post_platforms_2, "");
    assert.strictEqual(record.peer2_relationship_other, "");

});

test("showIf hides a question unless the outside field is above the cutoff", function () {

    var state = stateWithPeers();

    state.answers.drink_with = {

        0: 3

    };

    assert.strictEqual(core.buildRecord(config, state).peer1_drink_with, "");

    state.external = {

        self_drinks: "0"

    };

    assert.strictEqual(core.buildRecord(config, state).peer1_drink_with, "");

    state.external = {

        self_drinks: "4"

    };

    assert.strictEqual(core.buildRecord(config, state).peer1_drink_with, "3");
    assert.deepStrictEqual(core.gateFields(config), ["self_drinks"]);

});

test("self_drinks gate accepts any capitalization and treats blank or text as 0", function () {

    var drinkWith = config.questions.filter(function (question) {

        return question.id === "drink_with";

    })[0];

    function shown(external) {

        return core.isQuestionShown(drinkWith, external);

    }

    assert.deepStrictEqual(core.fieldSpellings("self_drinks"), ["self_drinks", "Self_Drinks"]);
    assert.strictEqual(shown({ self_drinks: "2" }), true);
    assert.strictEqual(shown({ Self_Drinks: "2" }), true);
    assert.strictEqual(shown({ SELF_DRINKS: "2" }), true);
    assert.strictEqual(shown({ self_drinks: "", Self_Drinks: "1" }), true);
    assert.strictEqual(shown({ Self_Drinks: "0" }), false);
    assert.strictEqual(shown({ self_drinks: " " }), false);
    assert.strictEqual(shown({ self_drinks: "yes" }), false);
    assert.strictEqual(shown({}), false);
    assert.strictEqual(shown(undefined), false);

});

test("Q3 asks only Fairfield students and non-Fairfield peers, and 3a only those marked Other", function () {

    var state = stateWithPeers();
    var record = core.buildRecord(config, state);
    var relationshipType = config.questions.filter(function (question) {

        return question.id === "relationship_type";

    })[0];

    assert.deepStrictEqual(core.eligiblePeers(config, state, relationshipType).map(function (peer) {

        return peer.slot;

    }), [0, 4]);

    assert.strictEqual(record.peer1_relationship_type, "9");
    assert.strictEqual(record.peer2_relationship_type, "");
    assert.strictEqual(record.peer3_relationship_type, "5");
    assert.strictEqual(record.peer1_relationship_type_other, "Cousin's friend");
    assert.strictEqual(record.peer2_relationship_type_other, "");
    assert.strictEqual(record.peer3_relationship_type_other, "");

    // Nobody qualifying means an empty page list, which the UI skips.
    state.answers.relationship = {

        0: 3,
        3: 4,
        4: 3

    };

    assert.deepStrictEqual(core.eligiblePeers(config, state, relationshipType), []);

});

test("Q17, Q22a and Q22b ask only peers connected on social media and seen posting", function () {

    var state = stateWithPeers();
    var record = core.buildRecord(config, state);

    function slots(id) {

        var question = config.questions.filter(function (item) {

            return item.id === id;

        })[0];

        return core.eligiblePeers(config, state, question).map(function (peer) {

            return peer.slot;

        });

    }

    // Peer 2 posted but is not connected; peer 3 is neither.
    assert.deepStrictEqual(slots("post_platforms"), [0]);
    assert.deepStrictEqual(slots("post_portrayal"), [0]);
    assert.deepStrictEqual(slots("post_actions"), [0]);
    assert.strictEqual(record.peer1_post_portrayal, "4");
    assert.strictEqual(record.peer2_post_portrayal, "");
    assert.strictEqual(record.peer1_post_actions_1, "3");
    assert.strictEqual(record.peer1_post_actions_2, "");
    assert.strictEqual(record.peer1_post_actions_4, "1");
    assert.strictEqual(record.peer2_post_actions_1, "");

    // Connected but every post item "Not in the past 30 days" does not qualify.
    state.answers.post_videos = {

        0: 0

    };

    assert.deepStrictEqual(slots("post_platforms"), []);

    // Any one of Q18-21 above 0 is enough.
    state.answers.post_comments = {

        0: 1

    };

    assert.deepStrictEqual(slots("post_actions"), [0]);

});

test("grid declares one column per peer and row", function () {

    var names = core.fieldNames(config);

    assert.ok(names.indexOf("peer1_post_actions_1") !== -1);
    assert.ok(names.indexOf("peer10_post_actions_4") !== -1);
    assert.ok(names.indexOf("peer1_post_actions") === -1);
    assert.ok(!names.some(function (name) {

        return /_platforms_/.test(name) && !/post_platforms/.test(name);

    }));

});

test("Dec 15 questions follow the document order and wording", function () {

    var ids = config.questions.map(function (question) {

        return question.id;

    });

    function find(id) {

        return config.questions[ids.indexOf(id)];

    }

    assert.deepStrictEqual(ids.slice(ids.indexOf("social_connected")), ["social_connected", "post_videos", "post_photos", "post_comments", "post_general", "post_platforms", "post_portrayal", "post_feelings", "post_actions", "post_reaction_text"]);
    assert.ok(!/on one occasion/.test(find("drink_freq").prompt));
    assert.deepStrictEqual(find("gender").options.slice(0, 2).map(function (option) {

        return option.label;

    }), ["Man (cis- or trans)", "Woman (cis- or trans)"]);
    assert.ok(["post_videos", "post_photos", "post_comments", "post_general"].every(function (id) {

        return /how often did you see each person post/.test(find(id).prompt);

    }));
    assert.ok(/\*\*where the person themself was not featured\*\*/.test(find("post_general").prompt));
    assert.ok(/\*\*Please do not include names or identifying details\.\*\*$/.test(find("post_reaction_text").prompt));
    assert.ok(/^\*\*Your identity/.test(find("alcohol_intro").bullets[1]));
    assert.deepStrictEqual(find("post_actions").options.map(function (option) {

        return option.label;

    }), ["Never", "Rarely", "Sometimes", "Often", "Very often"]);

});

test("Dec 14 questions keep their order, ids and options", function () {

    var ids = config.questions.map(function (question) {

        return question.id;

    });

    assert.deepStrictEqual(ids.slice(ids.indexOf("relationship_type"), ids.indexOf("relationship_type") + 2), ["relationship_type", "relationship_type_other"]);
    assert.deepStrictEqual(ids.slice(ids.indexOf("post_comments"), ids.indexOf("post_comments") + 2), ["post_comments", "post_general"]);

    function labels(id) {

        return config.questions[ids.indexOf(id)].options.map(function (option) {

            return option.value + " " + option.label;

        });

    }

    assert.strictEqual(labels("relationship_type")[8], "9 Other");
    assert.strictEqual(labels("relationship_type")[7], "8 Co-worker");
    assert.deepStrictEqual(labels("post_general"), labels("post_comments"));
    assert.deepStrictEqual(labels("post_feelings"), ["1 Very negatively", "2 Somewhat negatively", "3 Neutral", "4 Somewhat positively", "5 Very positively"]);
    assert.strictEqual(config.questions[ids.indexOf("post_reaction_text")].type, "textarea");

});

test("open response is one trimmed field per participant", function () {

    var record = core.buildRecord(config, stateWithPeers());
    var names = core.fieldNames(config);

    assert.strictEqual(record.post_reaction_text, "It makes me want to drink more");
    assert.strictEqual(record.peer1_post_general, "0");
    assert.strictEqual(record.peer1_post_feelings, "5");
    assert.strictEqual(names.filter(function (name) {

        return name.indexOf("post_reaction_text") !== -1;

    }).length, 1);

});

test("bolded peer names render as text, never as markup", function () {

    var source = fs.readFileSync(path.join(__dirname, "..", "src", "ui.js"), "utf8");

    function node(tag) {

        return {

            tag: tag,
            children: [],
            textContent: "",
            appendChild: function (child) {

                this.children.push(child);

            }

        };

    }

    var context = {

        document: {

            createElement: node,
            createTextNode: function (text) {

                return {

                    tag: "#text",
                    textContent: text

                };

            }

        }

    };

    vm.runInNewContext(source, context);

    var prompt = context.promptWithName("Who among these people knows {name}? Select everyone.", "<b>x</b>");

    assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML/.test(source));
    assert.deepStrictEqual(prompt.children.map(function (child) {

        return child.tag + ":" + child.textContent;

    }), ["#text:Who among these people knows ", "strong:<b>x</b>", "#text:? Select everyone."]);

    var bold = context.promptWithName("See {name} and **this part**.", "**N**");

    assert.deepStrictEqual(bold.children.map(function (child) {

        return child.tag + ":" + (child.children && child.children.length ? child.children[0].textContent : child.textContent);

    }), ["#text:See ", "strong:**N**", "#text: and ", "strong:this part", "#text:."]);

});

test("info pages store nothing", function () {

    assert.ok(!core.fieldNames(config).some(function (name) {

        return name.indexOf("alcohol_intro") !== -1;

    }));

});

test("validateConfig rejects follow-ups that point forward or lack values", function () {

    var errors = core.validateConfig({

        minPeers: 1,
        maxPeers: 3,
        questions: [

            {

                id: "early",
                type: "text",
                forPeers: {

                    question: "later",
                    values: [1]

                }

            },

            {

                id: "later",
                type: "choice",
                options: [{

                    value: 1,
                    label: "A"

                }]

            },

            {

                id: "missing_values",
                type: "text",
                forPeers: {

                    question: "later"

                }

            },

            {

                id: "gated",
                type: "text",
                showIf: {

                    field: "bad field",
                    above: 0

                }

            }

        ]

    });

    assert.strictEqual(errors.length, 3);

});

test("validateConfig rejects bad ids and types", function () {

    var errors = core.validateConfig({

        minPeers: 5,
        maxPeers: 3,
        questions: [

            {

                id: "Bad Id",
                type: "clickSelect"

            },

            {

                id: "a",
                type: "nope"

            },

            {

                id: "a",
                type: "choice"

            }

        ]

    });

    assert.strictEqual(errors.length, 5);

});

test("qsf ids match the formats Qualtrics validates on import", function () {

    var qsf = buildQsf("", ["peer_count"]);
    var entry = qsf.SurveyEntry;
    var blocks = qsf.SurveyElements[0].Payload;

    assert.match(entry.SurveyID, /^SV_[a-zA-Z0-9]{11,15}$/);
    assert.match(entry.SurveyOwnerID, /^URH?_[a-zA-Z0-9]{11,15}$/);
    assert.match(entry.CreatorID, /^URH?_[a-zA-Z0-9]{11,15}$/);
    assert.match(entry.SurveyActiveResponseSet, /^RS_[a-zA-Z0-9]{11,15}$/);
    assert.ok(entry.SurveyBrandID.length >= 1);

    blocks.forEach(function (block) {

        assert.match(block.ID, /^BL_[a-zA-Z0-9]{11,15}$/);

    });

    qsf.SurveyElements.forEach(function (element) {

        assert.strictEqual(element.SurveyID, entry.SurveyID);

    });

});

test("qsf declares gate fields unprefixed so a link can set them", function () {

    var qsf = buildQsf("", ["__js_peer_count"], ["self_drinks"]);
    var flow = qsf.SurveyElements[1].Payload.Flow;
    var declared = flow[0].EmbeddedData.map(function (field) {

        return field.Field;

    });

    assert.deepStrictEqual(declared, ["__js_peer_count", "self_drinks"]);
    assert.strictEqual(flow[1].ID, "BL_gensiNetwork001");

});

test("shipped config is valid", function () {

    assert.deepStrictEqual(core.validateConfig(config), []);

});

test("reshape builds long tables, skips Qualtrics label rows, strips prefix", function () {

    var csv = [

        "ResponseId,__js_peer_count,__js_peer1_closeness,__js_peer2_closeness,__js_peer3_closeness,__js_knows_1_2,__js_knows_1_3,__js_knows_2_3",
        "Response ID,peer_count,peer1_closeness,peer2_closeness,peer3_closeness,knows_1_2,knows_1_3,knows_2_3",
        "\"{\"\"ImportId\"\":\"\"_recordId\"\"}\",\"{\"\"ImportId\"\":\"\"x\"\"}\",,,,,,",
        "R_1,2,5,3,,1,,"

    ].join("\n");

    var output = reshape(csv);

    assert.strictEqual(output.peers, "response_id,peer_id,peer_label,closeness\nR_1,1,peer1,5\nR_1,2,peer2,3\n");
    assert.strictEqual(output.ties, "response_id,question,peer_a,peer_b,tie\nR_1,knows,1,2,1\n");

});
