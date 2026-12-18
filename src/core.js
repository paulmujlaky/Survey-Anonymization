var FIELD_PEER_COUNT = "peer_count";
var FIELD_SAME_NAME = "same_name_pairs";
var FIELD_COMPLETE = "gensi_complete";

var STORAGE_KINDS = {

    dragBoxes: "perPeer",
    choice: "perPeer",
    text: "perPeer",
    number: "perPeer",
    checkboxes: "perPeerMulti",
    grid: "perPeerGrid",
    clickSelect: "perPeerBinary",
    ties: "pairwise",
    textarea: "single",
    info: "none"

};

var NEEDS_OPTIONS = {

    dragBoxes: true,
    choice: true,
    checkboxes: true,
    grid: true

};

var PER_PEER_KINDS = ["perPeer", "perPeerMulti", "perPeerBinary", "perPeerGrid"];

function normalizeName(name) {

    return String(name)
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();

}

function findDuplicatePairs(peers) {

    var pairs = [];

    peers.forEach(function (peer, index) {

        peers.slice(index + 1).forEach(function (other) {

            if (normalizeName(peer.name) === normalizeName(other.name)) {

                pairs.push([peer.slot, other.slot]);

            }

        });

    });

    return pairs;

}

function tieKey(slotA, slotB) {

    return Math.min(slotA, slotB) + "-" + Math.max(slotA, slotB);

}

function peerLabel(number) {

    return "peer" + number;

}

function peerField(number, questionId) {

    return "peer" + number + "_" + questionId;

}

function tieField(questionId, numberA, numberB) {

    return questionId + "_" + numberA + "_" + numberB;

}

function forEachPair(count, callback) {

    for (var a = 1; a <= count; a++) {

        for (var b = a + 1; b <= count; b++) {

            callback(a, b);

        }

    }

}

function findQuestion(config, id) {

    return config.questions.filter(function (question) {

        return question.id === id;

    })[0];

}

function optionField(question, option) {

    return question.id + "_" + option.value;

}

function optionTextField(question, option) {

    return question.id + "_" + option.value + "_text";

}

function rowField(question, row) {

    return question.id + "_" + row.value;

}

// forPeers is one condition or a list that must all hold; a condition naming several
// questions holds when any one of them matches.
function peerConditions(question) {

    if (!question.forPeers) {

        return [];

    }

    var list = Array.isArray(question.forPeers) ? question.forPeers : [question.forPeers];

    return list.map(function (condition) {

        return {

            questions: [].concat(condition.question),
            values: condition.values || []

        };

    });

}

// Outside fields, set in Survey Flow, that decide whether a whole question is shown.
function gateFields(config) {

    var names = [];

    config.questions.forEach(function (question) {

        if (question.showIf && names.indexOf(question.showIf.field) === -1) {

            names.push(question.showIf.field);

        }

    });

    return names;

}

// Embedded Data names are case-sensitive, so a gate is read under both spellings researchers use.
function fieldSpellings(name) {

    var title = name.replace(/(^|_)([a-z])/g, function (match, separator, letter) {

        return separator + letter.toUpperCase();

    });

    return title === name ? [name] : [name, title];

}

// The first non-blank value whose name matches in any case.
function gateValue(external, field) {

    var values = external || {};
    var match = Object.keys(values).filter(function (name) {

        return name.toLowerCase() === field.toLowerCase() && String(values[name] || "").trim() !== "";

    })[0];

    return match ? String(values[match]).trim() : "";

}

// A blank or non-numeric field hides the question, so a missing value never opens a gate.
function isQuestionShown(question, external) {

    if (!question.showIf) {

        return true;

    }

    var raw = gateValue(external, question.showIf.field);

    return raw !== "" && Number(raw) > question.showIf.above;

}

function answerMatches(source, answer, values) {

    if (answer === undefined) {

        return false;

    }

    if (STORAGE_KINDS[source.type] === "perPeerBinary") {

        return Boolean(answer);

    }

    if (STORAGE_KINDS[source.type] === "perPeerGrid") {

        return Object.keys(answer).some(function (row) {

            return values.indexOf(answer[row]) !== -1;

        });

    }

    if (STORAGE_KINDS[source.type] === "perPeerMulti") {

        return answer.selected.some(function (value) {

            return values.indexOf(value) !== -1;

        });

    }

    return values.indexOf(answer) !== -1;

}

// A peer is asked about only when an earlier answer about that same peer qualifies them.
function isPeerEligible(config, state, question, slot) {

    if (!isQuestionShown(question, state.external)) {

        return false;

    }

    return peerConditions(question).every(function (condition) {

        return condition.questions.some(function (id) {

            var source = findQuestion(config, id);

            return isPeerEligible(config, state, source, slot) &&
                answerMatches(source, (state.answers[source.id] || {})[slot], condition.values);

        });

    });

}

function eligiblePeers(config, state, question) {

    return state.peers.filter(function (peer) {

        return isPeerEligible(config, state, question, peer.slot);

    });

}

function fieldNames(config) {

    var names = [FIELD_COMPLETE, FIELD_PEER_COUNT, FIELD_SAME_NAME];

    for (var peer = 1; peer <= config.maxPeers; peer++) {

        names.push(peerLabel(peer));

    }

    config.questions.forEach(function (question) {

        var kind = STORAGE_KINDS[question.type];

        if (kind === "none") {

            return;

        }

        if (kind === "single") {

            names.push(question.id);

            return;

        }

        if (kind === "pairwise") {

            forEachPair(config.maxPeers, function (a, b) {

                names.push(tieField(question.id, a, b));

            });

            return;

        }

        for (var number = 1; number <= config.maxPeers; number++) {

            if (kind === "perPeerGrid") {

                question.rows.forEach(function (row) {

                    names.push(peerField(number, rowField(question, row)));

                });

                continue;

            }

            if (kind !== "perPeerMulti") {

                names.push(peerField(number, question.id));

                continue;

            }

            question.options.forEach(function (option) {

                names.push(peerField(number, optionField(question, option)));

                if (option.textEntry) {

                    names.push(peerField(number, optionTextField(question, option)));

                }

            });

        }

    });

    return names;

}

function validateConfig(config) {

    var errors = [];
    var seen = {};

    if (!(config.minPeers >= 1 && config.minPeers <= config.maxPeers)) {

        errors.push("minPeers must be between 1 and maxPeers");

    }

    config.questions.forEach(function (question, index) {

        var label = "questions[" + index + "]";

        if (!/^[a-z][a-z0-9_]*$/.test(question.id || "")) {

            errors.push(label + ": id must be lowercase letters, digits or underscores");

        }

        if (seen[question.id]) {

            errors.push(label + ": duplicate id " + question.id);

        }

        seen[question.id] = true;

        if (!STORAGE_KINDS[question.type]) {

            errors.push(label + ": unknown type " + question.type);

        }

        if (NEEDS_OPTIONS[question.type] && !(question.options && question.options.length)) {

            errors.push(label + ": needs options");

        }

        if (question.type === "grid" && !(question.rows && question.rows.length)) {

            errors.push(label + ": needs rows");

        }

        if (question.forPeers) {

            peerConditions(question).forEach(function (condition) {

                condition.questions.forEach(function (id) {

                    var source = findQuestion(config, id);
                    var sourceKind = source && STORAGE_KINDS[source.type];

                    if (!source || source === question || config.questions.indexOf(source) > index) {

                        errors.push(label + ": forPeers must name an earlier question");

                    } else if (PER_PEER_KINDS.indexOf(sourceKind) === -1) {

                        errors.push(label + ": forPeers question must ask about each peer");

                    } else if (sourceKind !== "perPeerBinary" && !condition.values.length) {

                        errors.push(label + ": forPeers needs values");

                    }

                });

            });

            if (STORAGE_KINDS[question.type] === "pairwise") {

                errors.push(label + ": ties cannot use forPeers");

            }

        }

        if (question.showIf && !(/^[A-Za-z][A-Za-z0-9_]*$/.test(question.showIf.field || "") && typeof question.showIf.above === "number")) {

            errors.push(label + ": showIf needs a field name and a numeric above");

        }

    });

    return errors;

}

// Every declared field is written, blanks included, so no stale value can survive a rerun.
function buildRecord(config, state) {

    var record = {};

    fieldNames(config).forEach(function (name) {

        record[name] = "";

    });

    var numberBySlot = {};

    state.peers.forEach(function (peer, index) {

        numberBySlot[peer.slot] = index + 1;
        record[peerLabel(index + 1)] = peerLabel(index + 1);

    });

    record[FIELD_PEER_COUNT] = String(state.peers.length);

    record[FIELD_SAME_NAME] = state.confirmedPairs.map(function (pair) {

        return numberBySlot[pair[0]] + "-" + numberBySlot[pair[1]];

    }).join(";");

    config.questions.forEach(function (question) {

        var kind = STORAGE_KINDS[question.type];
        var answers = state.answers[question.id] || {};

        if (kind === "none" || !isQuestionShown(question, state.external)) {

            return;

        }

        if (kind === "single") {

            record[question.id] = String(answers.value || "").trim();

            return;

        }

        if (kind === "pairwise") {

            state.peers.forEach(function (peer, index) {

                state.peers.slice(index + 1).forEach(function (other) {

                    var field = tieField(question.id, numberBySlot[peer.slot], numberBySlot[other.slot]);

                    record[field] = answers[tieKey(peer.slot, other.slot)] ? "1" : "0";

                });

            });

            return;

        }

        // Peers a question skipped stay blank, so "not asked" never reads as "no".
        eligiblePeers(config, state, question).forEach(function (peer) {

            var value = answers[peer.slot];
            var number = numberBySlot[peer.slot];
            var field = peerField(number, question.id);

            if (kind === "perPeerGrid") {

                question.rows.forEach(function (row) {

                    var cell = value ? value[row.value] : undefined;

                    record[peerField(number, rowField(question, row))] = cell === undefined ? "" : String(cell);

                });

            } else if (kind === "perPeerMulti") {

                var selected = value ? value.selected : [];

                question.options.forEach(function (option) {

                    var checked = selected.indexOf(option.value) !== -1;

                    record[peerField(number, optionField(question, option))] = checked ? "1" : "0";

                    if (option.textEntry && checked) {

                        record[peerField(number, optionTextField(question, option))] = String(value.text || "").trim();

                    }

                });

            } else if (kind === "perPeerBinary") {

                record[field] = value ? "1" : "0";

            } else if (value !== undefined && value !== "") {

                record[field] = String(value);

            }

        });

    });

    record[FIELD_COMPLETE] = "1";

    return record;

}

if (typeof module !== "undefined") {

    module.exports = {

        normalizeName: normalizeName,
        findDuplicatePairs: findDuplicatePairs,
        tieKey: tieKey,
        gateFields: gateFields,
        fieldSpellings: fieldSpellings,
        isQuestionShown: isQuestionShown,
        eligiblePeers: eligiblePeers,
        fieldNames: fieldNames,
        validateConfig: validateConfig,
        buildRecord: buildRecord,
        FIELD_COMPLETE: FIELD_COMPLETE

    };

}
